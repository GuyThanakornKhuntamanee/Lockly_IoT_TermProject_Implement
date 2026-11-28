"""Health, SSE stream, kiosk bootstrap config and mock-mode dev controls."""

from __future__ import annotations

import asyncio
import json
import time

from fastapi import APIRouter, Header, Request
from fastapi.responses import StreamingResponse

from ..ai import AiSimulator
from ..hardware.lighting import MockLight
from ..hardware.presence import MockPresence
from ..models import AiBody, LightBody, PresenceBody
from ..security import unsign
from ..services.locker import DomainError, LockerService
from .deps import ADMIN_COOKIE, admin_session, is_loopback, require_kiosk

router = APIRouter(tags=["system"])


def service(request: Request) -> LockerService:
    return request.app.state.service


@router.get("/health")
async def health(request: Request) -> dict:
    svc = service(request)
    return {
        "status": "ok",
        "mode": svc.settings.app_mode,
        "at": time.time(),
        "services": {
            "mqtt": svc.mqtt.connected,
            "ai": await svc._ai_healthy(),
            "telemetry": await svc.telemetry.healthy(),
        },
        "node": {
            "online": svc.registry.node.online(svc.settings.mqtt_stale_seconds),
            "lock_state": svc.registry.node.lock_state,
        },
        "locker": svc.locker.get("status"),
    }


@router.get("/api/config")
async def config(request: Request) -> dict:
    """Kiosk bootstrap. The kiosk token is issued only to the local host.

    Non-secret settings are returned everywhere so the mobile and admin pages can
    boot through a tunnel; the kiosk page blocks itself when the token is absent.
    """
    settings = request.app.state.settings
    local = is_loopback(request)
    return {
        "mode": settings.app_mode,
        "kiosk_token": settings.kiosk_token if local else None,
        "kiosk_local": local,
        "public_base_url": settings.public_base_url,
        "locker_id": settings.locker_id,
        "pricing": service(request).pricing.snapshot(),
        "camera": settings.camera_source,
        "presence": settings.presence_source,
        "light": settings.light_source,
    }


@router.get("/api/events")
async def events(
    request: Request,
    scope: str,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
):
    settings = request.app.state.settings
    if scope == "kiosk":
        require_kiosk(settings, token or x_kiosk_token)
        scopes = {"kiosk"}
    elif scope == "admin":
        admin_session(settings, request.cookies.get(ADMIN_COOKIE))
        scopes = {"admin"}
    elif scope == "owner":
        payload = unsign(token or "", settings.admin_session_secret)
        if not payload or payload.get("scope") not in {"owner", "shared"}:
            raise DomainError(401, "owner_unauthorized", "Owner session expired")
        scopes = {f"owner:{payload['tx']}"}
    else:
        raise DomainError(400, "bad_scope", "scope must be kiosk, admin or owner")

    bus = request.app.state.bus
    queue = await bus.subscribe(scopes)

    async def stream():
        try:
            yield "retry: 3000\n\n"
            # No history replay: a reconnect must not trigger a burst of client
            # re-renders (that looked like flicker). Clients fetch state on load.
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15)
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
                else:
                    yield f"data: {json.dumps(event.as_dict(), separators=(',', ':'))}\n\n"
        finally:
            await bus.unsubscribe(queue)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


def _dev_only(request: Request) -> LockerService:
    svc = service(request)
    if svc.settings.app_mode != "mock":
        raise DomainError(403, "dev_disabled", "Dev controls are disabled in real mode")
    if not is_loopback(request):
        raise DomainError(403, "dev_local_only", "Dev controls are local only")
    return svc


@router.get("/api/dev/state")
async def dev_state(request: Request) -> dict:
    svc = _dev_only(request)
    return {
        "sensors": svc.sensors_snapshot(),
        "locker": svc.locker,
        "tx": svc.tx_admin(svc.active_tx) if svc.active_tx else None,
        "ai_outcome": getattr(svc.ai, "outcome", None),
    }


@router.post("/api/dev/presence")
async def dev_presence(body: PresenceBody, request: Request) -> dict:
    _dev_only(request)
    sensor = request.app.state.presence
    if not isinstance(sensor, MockPresence):
        raise DomainError(409, "not_mock", "Presence source is not simulated")
    sensor.set_distance(body.distance_cm)
    return {"distance_cm": body.distance_cm}


@router.post("/api/dev/light")
async def dev_light(body: LightBody, request: Request) -> dict:
    _dev_only(request)
    sensor = request.app.state.light
    if not isinstance(sensor, MockLight):
        raise DomainError(409, "not_mock", "Light source is not simulated")
    sensor.set_raw(body.raw_value)
    return {"raw_value": body.raw_value}


@router.post("/api/dev/ai")
async def dev_ai(body: AiBody, request: Request) -> dict:
    svc = _dev_only(request)
    if not isinstance(svc.ai, AiSimulator):
        raise DomainError(409, "not_mock", "AI client is not the simulator")
    svc.ai.set_outcome(body.outcome)
    return {"outcome": body.outcome}


@router.post("/api/dev/reset")
async def dev_reset(request: Request) -> dict:
    """Abandon any in-flight session (mock mode, local only)."""
    svc = _dev_only(request)
    return await svc.dev_reset()

