"""Admin API. Session cookie, server-side authorisation, no client-side flags."""

from __future__ import annotations

import hmac
import time

from fastapi import APIRouter, Depends, Request, Response

from ..models import AdminLogin, CommandBody, LockerBody
from ..security import sign
from ..services.locker import DomainError, LockerService
from .deps import ADMIN_COOKIE, LoginLimiter, admin_session, client_key

router = APIRouter(prefix="/api/admin", tags=["admin"])
limiter = LoginLimiter()


def service(request: Request) -> LockerService:
    return request.app.state.service


def require_admin(request: Request) -> dict:
    return admin_session(
        request.app.state.settings, request.cookies.get(ADMIN_COOKIE)
    )


@router.post("/login")
async def login(body: AdminLogin, request: Request, response: Response) -> dict:
    settings = request.app.state.settings
    limiter.check(client_key(request))
    user_ok = hmac.compare_digest(body.username, settings.admin_username)
    pass_ok = hmac.compare_digest(body.password, settings.admin_password)
    if not (user_ok and pass_ok):
        raise DomainError(401, "invalid_credentials", "Incorrect username or password")
    token = sign({"scope": "admin", "user": body.username}, settings.admin_session_secret, 8 * 3600)
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        httponly=True,
        samesite="lax",
        max_age=8 * 3600,
        # The public tunnel can use HTTPS while the on-site Admin screen is
        # deliberately opened over a private-LAN HTTP address.  A Secure cookie
        # is ignored by browsers on that HTTP address, which prevents all live
        # Admin API requests (including GPIO sensor values) from authenticating.
        secure=request.url.scheme == "https",
    )
    return {"user": body.username, "expires_in": 8 * 3600}


@router.post("/logout")
async def logout(response: Response) -> dict:
    response.delete_cookie(ADMIN_COOKIE)
    return {"ok": True}


@router.get("/session")
async def session(request: Request) -> dict:
    """Never 401 here: the UI probes this on load and a 401 is noise."""
    try:
        admin_session(request.app.state.settings, request.cookies.get(ADMIN_COOKIE))
        return {"authenticated": True}
    except DomainError:
        return {"authenticated": False}


@router.get("/overview")
async def overview(request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).admin_overview()


@router.get("/transactions")
async def transactions(request: Request, limit: int = 100, _: dict = Depends(require_admin)) -> list[dict]:
    return await service(request).list_transactions(min(limit, 500))


@router.get("/inspections")
async def inspections(request: Request, limit: int = 50, _: dict = Depends(require_admin)) -> list[dict]:
    return await service(request).list_inspections(min(limit, 200))


@router.get("/incidents")
async def incidents(request: Request, limit: int = 50, _: dict = Depends(require_admin)) -> list[dict]:
    return await service(request).list_incidents(min(limit, 200))


@router.post("/incidents/{incident_id}/resolve")
async def resolve_incident(incident_id: str, request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).resolve_incident(incident_id)


@router.get("/sensors")
async def sensors(request: Request, minutes: int = 60, _: dict = Depends(require_admin)) -> dict:
    svc = service(request)
    minutes = max(1, min(minutes, 24 * 60))
    series = {}
    for measurement, field in (
        ("weight", "value_kg"),
        ("temperature", "value_c"),
        ("motion", "vibration_score"),
        ("light", "level"),
        ("presence", "distance_cm"),
    ):
        try:
            series[measurement] = await svc.telemetry.history(measurement, field, minutes)
        except Exception:  # noqa: BLE001 - a broken history must not break live data
            series[measurement] = []
    return {"latest": svc.sensors_snapshot(), "series": series, "minutes": minutes}


@router.get("/settings")
async def settings(request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).settings_view()


@router.post("/settings")
async def save_settings(body: dict, request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).save_settings(body)


@router.post("/locker/status")
async def locker_status(body: LockerBody, request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).set_locker_status(body.status)


@router.post("/locker/command")
async def locker_command(body: CommandBody, request: Request, _: dict = Depends(require_admin)) -> dict:
    action = "beep" if body.action == "beep" else body.action
    if action == "beep":
        # Firmware spells this "buzzer" with an explicit state.
        result = await service(request).mqtt.send("buzzer")
        return result
    return await service(request).manual_command(action)


@router.post("/recovery/resolve")
async def resolve_recovery(request: Request, _: dict = Depends(require_admin)) -> dict:
    return await service(request).resolve_recovery()


@router.post("/session/cancel")
async def cancel_session(request: Request, _: dict = Depends(require_admin)) -> dict:
    """Clear a stuck reservation that never reached storage."""
    return await service(request).admin_cancel_session()


@router.post("/demo/reset")
async def demo_reset(request: Request, _: dict = Depends(require_admin)) -> dict:
    """Admin-only: end the current storage and make locker 01 available."""
    return await service(request).admin_demo_reset()


@router.get("/health")
async def health(request: Request, _: dict = Depends(require_admin)) -> dict:
    svc = service(request)
    return {
        "at": time.time(),
        "services": {
            "mqtt": svc.mqtt.connected,
            "ai": await svc._ai_healthy(),
            "telemetry": await svc.telemetry.healthy(),
        },
        "telemetry_failures": svc.telemetry.failures(),
    }
