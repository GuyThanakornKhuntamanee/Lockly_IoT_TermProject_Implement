"""Mobile owner API: claim, storage view, pickup pass, sharing, history."""

from __future__ import annotations

import asyncio
import time

from fastapi import APIRouter, Header, Request

from ..models import ClaimBody, ShareBody
from ..services.locker import DomainError, LockerService
from .deps import bearer

router = APIRouter(prefix="/api", tags=["owner"])


def service(request: Request) -> LockerService:
    return request.app.state.service


def owner_token(authorization: str | None, x_owner_token: str | None) -> str:
    token = bearer(authorization) or x_owner_token
    if not token:
        raise DomainError(401, "owner_unauthorized", "Open the claim link from the kiosk first")
    return token


@router.post("/owner/claim")
async def claim(body: ClaimBody, request: Request) -> dict:
    return await service(request).claim(body.token)


@router.get("/owner/storage")
async def storage(
    request: Request,
    authorization: str | None = Header(default=None),
    x_owner_token: str | None = Header(default=None),
) -> dict:
    return await service(request).owner_storage(owner_token(authorization, x_owner_token))


@router.get("/owner/history")
async def history(
    request: Request,
    authorization: str | None = Header(default=None),
    x_owner_token: str | None = Header(default=None),
) -> list[dict]:
    return await service(request).history(owner_token(authorization, x_owner_token))


@router.post("/owner/pickup-qr")
async def pickup_qr(
    request: Request,
    authorization: str | None = Header(default=None),
    x_owner_token: str | None = Header(default=None),
) -> dict:
    svc = service(request)
    token = owner_token(authorization, x_owner_token)
    tx_id = svc.owner_tx_id(token)
    qr = await svc.pickup_token(tx_id)
    return {
        "token": qr,
        "url": f"{svc.settings.public_base_url}/pickup?t={qr}",
        "expires_in": svc.settings.pickup_token_ttl_seconds,
    }


@router.post("/owner/share")
async def share(
    body: ShareBody,
    request: Request,
    authorization: str | None = Header(default=None),
    x_owner_token: str | None = Header(default=None),
) -> dict:
    return await service(request).share(owner_token(authorization, x_owner_token), body.nickname, body.ttl_minutes)


@router.delete("/owner/share/{grant_id}")
async def revoke(
    grant_id: str,
    request: Request,
    authorization: str | None = Header(default=None),
    x_owner_token: str | None = Header(default=None),
) -> dict:
    return await service(request).revoke_share(owner_token(authorization, x_owner_token), grant_id)


@router.post("/shared/accept")
async def accept_shared(body: ClaimBody, request: Request) -> dict:
    return await service(request).accept_share(body.token)


@router.get("/payment/{session_id}")
async def payment_view(session_id: str, request: Request) -> dict:
    session = await asyncio.to_thread(service(request).store.get, f"payments/{session_id}")
    if not session:
        raise DomainError(404, "payment_not_found", session_id)
    expired = session["status"] == "pending" and session["expires_at"] < time.time()
    return {
        "id": session["id"],
        "amount_satang": session["amount_satang"],
        "amount_thb": round(session["amount_satang"] / 100, 2),
        "status": "expired" if expired else session["status"],
        "expires_at": session["expires_at"],
        "method": "simulated",
    }


@router.post("/payment/{session_id}/confirm")
async def payment_confirm(session_id: str, request: Request) -> dict:
    session = await service(request).confirm_payment(session_id)
    return {
        "id": session["id"],
        "status": session["status"],
        "amount_satang": session["amount_satang"],
        "paid_at": session.get("paid_at"),
    }
