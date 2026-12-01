"""Retrieval: the kiosk reads the owner's pickup QR with the Pi camera."""

from __future__ import annotations

import cv2
import numpy as np

from app.api.kiosk import pickup_token_from_qr
from app.hardware.camera import Capture
from conftest import KIOSK, deposit_to_active


def qr_jpeg(text: str) -> bytes:
    code = cv2.QRCodeEncoder.create().encode(text)
    code = cv2.resize(code, None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST)
    frame = np.full((1232, 1640), 255, dtype=np.uint8)
    y, x = (1232 - code.shape[0]) // 2, (1640 - code.shape[1]) // 2
    frame[y:y + code.shape[0], x:x + code.shape[1]] = code
    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(frame, cv2.COLOR_GRAY2BGR))
    assert ok
    return buf.tobytes()


def show_to_camera(service, text: str | None) -> None:
    jpeg = qr_jpeg(text) if text else cv2.imencode(".jpg", np.zeros((120, 160, 3), np.uint8))[1].tobytes()
    service.camera.grab = lambda *a, **k: Capture(jpeg=jpeg, width=1640, height=1232)


def test_pickup_token_from_qr_accepts_url_or_bare_token():
    assert pickup_token_from_qr("https://x.trycloudflare.com/pickup?t=abc.def") == "abc.def"
    assert pickup_token_from_qr(" abc.def ") == "abc.def"
    assert pickup_token_from_qr("https://example.com/other") == ""


def test_no_qr_in_frame_is_not_an_error(client, service):
    show_to_camera(service, None)
    r = client.post("/api/kiosk/pickup/scan-camera", headers=KIOSK)
    assert r.status_code == 200
    assert r.json() == {"found": False}


def test_valid_pickup_qr_opens_the_retrieval(client, service):
    stored = deposit_to_active(client, service)
    claim = client.post("/api/owner/claim", json={"token": stored["claim"]}).json()
    owner = {"Authorization": f"Bearer {claim['token']}"}
    pickup = client.post("/api/owner/pickup-qr", headers=owner).json()

    show_to_camera(service, pickup["url"])
    r = client.post("/api/kiosk/pickup/scan-camera", headers=KIOSK)
    assert r.status_code == 200, r.text
    assert r.json()["found"] is True
    assert r.json()["tx"]["id"] == stored["tx_id"]


def test_foreign_qr_is_rejected(client, service):
    show_to_camera(service, "https://example.com/not-a-pickup-pass")
    r = client.post("/api/kiosk/pickup/scan-camera", headers=KIOSK)
    assert r.status_code == 401


def test_scan_camera_requires_the_kiosk_token(client, service):
    show_to_camera(service, None)
    assert client.post("/api/kiosk/pickup/scan-camera").status_code in (401, 403)


def test_bare_pickup_token_qr_opens_the_retrieval(client, service):
    stored = deposit_to_active(client, service)
    claim = client.post("/api/owner/claim", json={"token": stored["claim"]}).json()
    owner = {"Authorization": f"Bearer {claim['token']}"}
    pickup = client.post("/api/owner/pickup-qr", headers=owner).json()

    show_to_camera(service, pickup["token"])  # the phone now shows only the token
    r = client.post("/api/kiosk/pickup/scan-camera", headers=KIOSK)
    assert r.status_code == 200, r.text
    assert r.json()["tx"]["id"] == stored["tx_id"]
    frame = client.get("/api/kiosk/pickup/last-frame", headers=KIOSK)
    assert frame.status_code == 200 and frame.headers["content-type"] == "image/jpeg"
