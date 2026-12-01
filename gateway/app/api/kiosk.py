"""Kiosk API: deposit and retrieval journeys plus capture helpers."""

from __future__ import annotations

import asyncio
import logging
from urllib.parse import parse_qs, urlparse

from fastapi import APIRouter, File, Header, Request, UploadFile
from fastapi.responses import FileResponse, Response, StreamingResponse

from ..hardware.camera import PREVIEW_SIZE, CameraError, decode_qr, read_upload
from ..models import FocusBody, SessionPin, VerifyPinBody
from ..services.locker import DomainError, LockerService
from .deps import require_kiosk

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/kiosk", tags=["kiosk"])


def service(request: Request) -> LockerService:
    return request.app.state.service


def kiosk(request: Request, token: str | None) -> None:
    require_kiosk(request.app.state.settings, token)


@router.get("/state")
async def state(request: Request, x_kiosk_token: str | None = Header(default=None)) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).kiosk_state()


@router.post("/deposit")
async def start_deposit(request: Request, x_kiosk_token: str | None = Header(default=None)) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).start_deposit()


@router.post("/deposit/{tx_id}/capture")
async def prepare_capture(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    """Turn on extra light if the room is dark, then tell the UI to flash white."""
    kiosk(request, x_kiosk_token)
    svc = service(request)
    light = svc.registry.get("light", svc.settings.mqtt_stale_seconds)
    value = light["value"] if light and isinstance(light["value"], dict) else {}
    low = bool(value.get("low_light"))
    usb = False
    if low:
        usb = svc.usb_lights.set(True)
    return {
        "screen_flash": True,
        "usb_lights": usb,
        "low_light": low if light else None,
        "settle_ms": svc.settings.screen_flash_settle_ms,
    }


@router.post("/deposit/{tx_id}/inspection")
async def inspect(
    tx_id: str,
    request: Request,
    flash_ack: bool = False,
    image: UploadFile | None = File(default=None),
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    kiosk(request, x_kiosk_token)
    svc = service(request)
    try:
        if image is not None:
            jpeg = read_upload(await image.read())
        else:
            await asyncio.sleep((svc.settings.screen_flash_settle_ms if flash_ack else 0) / 1000)
            capture = await asyncio.to_thread(svc.camera.grab)
            jpeg = capture.jpeg
        return await svc.inspect_item(tx_id, jpeg)
    except CameraError as exc:
        raise DomainError(503, "camera_unavailable", str(exc)) from exc
    finally:
        svc.usb_lights.restore()


@router.post("/deposit/{tx_id}/unlock")
async def unlock_deposit(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).unlock_for_deposit(tx_id)


@router.post("/deposit/{tx_id}/measure")
async def measure(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).measure_deposit(tx_id)


@router.post("/deposit/{tx_id}/confirm")
async def confirm(
    tx_id: str,
    body: SessionPin,
    request: Request,
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    kiosk(request, x_kiosk_token)
    if body.pin != body.confirm:
        raise DomainError(400, "pin_mismatch", "PIN entries do not match")
    return await service(request).confirm_deposit(tx_id, body.pin)


@router.post("/deposit/{tx_id}/lock")
async def lock_deposit(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).lock_after_deposit(tx_id)


@router.post("/deposit/{tx_id}/cancel")
async def cancel_deposit(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).cancel_deposit(tx_id)


@router.post("/scan")
async def scan(
    body: dict, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    token = str(body.get("token", ""))
    return await service(request).scan_pickup(token)


@router.post("/retrieval/{tx_id}/verify")
async def verify(
    tx_id: str,
    body: VerifyPinBody,
    request: Request,
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).verify_pin(tx_id, body.pin)


@router.get("/retrieval/{tx_id}/quote")
async def quote(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return service(request).quote(tx_id)


@router.post("/retrieval/{tx_id}/payment")
async def payment(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).create_payment(tx_id)


@router.post("/retrieval/{tx_id}/unlock")
async def unlock_retrieval(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).unlock_for_retrieval(tx_id)


@router.post("/retrieval/{tx_id}/complete")
async def complete_retrieval(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).complete_retrieval(tx_id)


@router.post("/retrieval/{tx_id}/finish")
async def finish_retrieval(
    tx_id: str, request: Request, x_kiosk_token: str | None = Header(default=None)
) -> dict:
    kiosk(request, x_kiosk_token)
    return await service(request).finish_retrieval(tx_id)


@router.post("/qr/scan")
async def qr_scan(
    request: Request,
    image: UploadFile = File(...),
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    kiosk(request, x_kiosk_token)
    jpeg = read_upload(await image.read())
    payload = await asyncio.to_thread(decode_qr, jpeg)
    if not payload:
        raise DomainError(422, "qr_not_found", "No QR code in this frame")
    return {"token": payload}


def pickup_token_from_qr(payload: str) -> str:
    """The mobile pickup pass encodes `<base>/pickup?t=<token>`; accept a bare token too."""
    text = payload.strip()
    if "://" in text or text.startswith("/"):
        values = parse_qs(urlparse(text).query).get("t")
        return values[0] if values else ""
    return text


@router.post("/pickup/scan-camera")
async def pickup_scan_camera(
    request: Request,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    """Retrieval screen: grab a frame from the Pi camera and read the pickup QR.

    The kiosk polls this while the scan screen is open.  No QR in the frame is a
    normal outcome (`found: false`), not an error; a QR that is not a valid,
    unexpired pickup pass raises the same errors as `/scan`.
    """
    kiosk(request, x_kiosk_token or token)
    svc = service(request)
    try:
        grab = getattr(svc.camera, "grab_for_scan", svc.camera.grab)
        capture = await asyncio.to_thread(grab)
    except CameraError as exc:
        raise DomainError(503, "camera_unavailable", str(exc)) from exc
    request.app.state.last_scan_jpeg = capture.jpeg  # for /pickup/last-frame
    payload = await asyncio.to_thread(decode_qr, capture.jpeg)
    if not payload:
        return {"found": False}
    pickup = pickup_token_from_qr(payload)
    if not pickup:
        raise DomainError(401, "invalid_pickup_token", "QR code is not a Lockly pickup pass")
    return {"found": True, "tx": await svc.scan_pickup(pickup)}


@router.get("/pickup/last-frame")
async def pickup_last_frame(
    request: Request,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
) -> Response:
    """The last frame the pickup scanner looked at (diagnosing unread QR codes)."""
    kiosk(request, x_kiosk_token or token)
    jpeg = getattr(request.app.state, "last_scan_jpeg", None)
    if not jpeg:
        raise DomainError(404, "no_frame", "The scanner has not captured a frame yet")
    return Response(jpeg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.get("/inspections/{inspection_id}/image")
async def inspection_image(
    inspection_id: str,
    request: Request,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
):
    """The capture for review. Local kiosk only; never exposed through the tunnel."""
    kiosk(request, x_kiosk_token or token)
    svc = service(request)
    inspection = await asyncio.to_thread(svc.store.get, f"inspections/{inspection_id}")
    if not inspection or not inspection.get("capture"):
        raise DomainError(404, "inspection_not_found", inspection_id)
    path = svc.captures_dir / inspection["capture"]
    if not path.exists():
        raise DomainError(404, "capture_missing", inspection_id)
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.get("/camera/info")
async def camera_info(
    request: Request,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    """Focus/exposure readout so the lens can be tuned on the real rig."""
    kiosk(request, x_kiosk_token or token)
    camera = service(request).camera
    info = {"source": type(camera).__name__}
    if hasattr(camera, "focus_info"):
        info.update(await asyncio.to_thread(camera.focus_info))
    return info


@router.post("/camera/focus")
async def camera_focus(
    body: FocusBody,
    request: Request,
    token: str | None = None,
    x_kiosk_token: str | None = Header(default=None),
) -> dict:
    """Typed focus control for tuning the Camera Module 3 on the real rig."""
    kiosk(request, x_kiosk_token or token)
    camera = service(request).camera
    if not hasattr(camera, "set_focus"):
        raise DomainError(409, "no_focus_control", "This camera adapter has no focus control")
    return await asyncio.to_thread(camera.set_focus, body.mode, body.lens_position)


@router.get("/camera/still")
async def still(request: Request, token: str | None = None, x_kiosk_token: str | None = Header(default=None)) -> Response:
    kiosk(request, x_kiosk_token or token)
    capture = await asyncio.to_thread(service(request).camera.grab)
    return Response(capture.jpeg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.get("/camera/stream")
async def stream(request: Request, token: str | None = None, x_kiosk_token: str | None = Header(default=None)):
    """MJPEG preview. The kiosk token is the credential; it is never an open feed."""
    kiosk(request, x_kiosk_token or token)
    camera = service(request).camera

    async def frames():
        while True:
            capture = await asyncio.to_thread(camera.grab, PREVIEW_SIZE)
            yield b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(capture.jpeg)).encode() + b"\r\n\r\n" + capture.jpeg + b"\r\n"
            # Avoid sending stale buffered frames while still limiting CPU use.
            await asyncio.sleep(0.06)

    return StreamingResponse(frames(), media_type="multipart/x-mixed-replace; boundary=frame")





