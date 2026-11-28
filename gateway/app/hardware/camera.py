"""Camera adapters: synthetic (mock), USB webcam (dev) and Picamera2 (Pi).

Only one camera controller exists, and it is opened lazily so a kiosk that never
takes a photo never owns the device.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass

import cv2
import numpy as np

from ..config import Settings

log = logging.getLogger(__name__)

PREVIEW_SIZE = (960, 540)
STILL_SIZE = (1640, 1232)


@dataclass
class Capture:
    jpeg: bytes
    width: int
    height: int

    def as_dict(self) -> dict:
        return {"bytes": len(self.jpeg), "width": self.width, "height": self.height}


class CameraError(RuntimeError):
    pass


class Camera:
    def __init__(self) -> None:
        self.active = False
        self.sessions = 0

    def open(self) -> None: ...
    def close(self) -> None: ...
    def grab(self, size: tuple[int, int] = STILL_SIZE) -> Capture: ...

    def stream(self, fps: int = 8):
        while True:
            capture = self.grab(PREVIEW_SIZE)
            yield capture.jpeg
            time.sleep(max(0.02, 1 / max(1, fps)))


class MockCamera(Camera):
    """Synthetic JPEG labelled as simulated so it is never mistaken for a photo."""

    def grab(self, size: tuple[int, int] = STILL_SIZE) -> Capture:
        width, height = size
        frame = np.full((height, width, 3), 28, dtype=np.uint8)
        cv2.rectangle(frame, (width // 6, height // 4), (width * 5 // 6, height * 3 // 4), (60, 60, 60), -1)
        cv2.putText(frame, "MOCK CAMERA", (width // 12, height // 8), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (220, 220, 220), 3)
        cv2.putText(frame, time.strftime("%Y-%m-%d %H:%M:%S"), (width // 12, height * 7 // 8), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (140, 200, 255), 2)
        ok, buffer = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        if not ok:
            raise CameraError("could not encode mock frame")
        return Capture(jpeg=buffer.tobytes(), width=width, height=height)


class WebcamCamera(Camera):
    def __init__(self, index: int = 0) -> None:
        super().__init__()
        self.index = index
        self._device: cv2.VideoCapture | None = None

    def open(self) -> None:
        if self._device is None:
            device = cv2.VideoCapture(self.index, cv2.CAP_DSHOW)
            if not device.isOpened():
                device.release()
                raise CameraError(f"webcam {self.index} is not available")
            self._device = device

    def close(self) -> None:
        if self._device is not None:
            self._device.release()
            self._device = None

    def grab(self, size: tuple[int, int] = STILL_SIZE) -> Capture:
        self.open()
        assert self._device is not None
        self._device.set(cv2.CAP_PROP_FRAME_WIDTH, size[0])
        self._device.set(cv2.CAP_PROP_FRAME_HEIGHT, size[1])
        for _ in range(3):  # let exposure settle
            ok, frame = self._device.read()
        if not ok or frame is None:
            raise CameraError("webcam frame read failed")
        frame = cv2.resize(frame, size)
        ok, buffer = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
        if not ok:
            raise CameraError("could not encode webcam frame")
        return Capture(jpeg=buffer.tobytes(), width=size[0], height=size[1])


class PiCamera(Camera):
    """Picamera2 with two streams: high-res stills and a light preview."""

    def __init__(self) -> None:
        super().__init__()
        self._camera = None

    def open(self) -> None:
        if self._camera is not None:
            return
        try:
            from picamera2 import Picamera2  # noqa: PLC0415 - optional platform dependency
        except ImportError as exc:
            raise CameraError("picamera2 is not installed on this host") from exc
        camera = Picamera2()
        camera.configure(
            camera.create_video_configuration(
                main={"size": STILL_SIZE, "format": "XBGR8888"},
                lores={"size": PREVIEW_SIZE, "format": "YUV420"},
                display="lores",
            )
        )
        camera.start()
        self._camera = camera
        time.sleep(0.6)
        # Camera Module 3 has autofocus; run one full AF cycle and let exposure settle
        # before the first still, otherwise the first frame is frequently blurry.
        if hasattr(camera, "autofocus_cycle"):
            try:
                camera.autofocus_cycle()
            except Exception:  # noqa: BLE001 - fixed-focus modules have no AF
                pass
        time.sleep(0.4)

    def close(self) -> None:
        if self._camera is not None:
            self._camera.stop()
            self._camera.close()
            self._camera = None

    def grab(self, size: tuple[int, int] = STILL_SIZE) -> Capture:
        self.open()
        assert self._camera is not None
        stream = "lores" if size == PREVIEW_SIZE else "main"
        if stream == "main":
            self._camera.capture_array("main")  # discard: first frame can be dark/unfocused
        array = self._camera.capture_array(stream)
        if stream == "lores":  # YUV420 -> BGR for JPEG
            frame = cv2.cvtColor(array, cv2.COLOR_YUV2BGR_I420)
        else:
            frame = cv2.cvtColor(array, cv2.COLOR_BGRA2BGR)
        if (frame.shape[1], frame.shape[0]) != size:
            frame = cv2.resize(frame, size)
        ok, buffer = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
        if not ok:
            raise CameraError("could not encode camera frame")
        return Capture(jpeg=buffer.tobytes(), width=size[0], height=size[1])


def build_camera(settings: Settings) -> Camera:
    if settings.camera_source == "picamera":
        return PiCamera()
    if settings.camera_source == "webcam":
        return WebcamCamera()
    return MockCamera()


def decode_qr(jpeg: bytes) -> str | None:
    array = np.frombuffer(jpeg, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        return None
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    text, _points, _ = cv2.QRCodeDetector().detectAndDecode(gray)
    return text or None


def encode_png(jpeg: bytes) -> bytes:
    """Re-encode for display where a lossless frame is preferred."""
    array = np.frombuffer(jpeg, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        return jpeg
    return cv2.imencode(".png", image)[1].tobytes()


def jpeg_size(jpeg: bytes) -> tuple[int, int]:
    array = np.frombuffer(jpeg, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        return (0, 0)
    return image.shape[1], image.shape[0]


def read_upload(data: bytes) -> bytes:
    """Validate that an uploaded capture really is a decodable image."""
    if not data:
        raise CameraError("empty image")
    array = np.frombuffer(data, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        raise CameraError("image could not be decoded")
    return data


__all__ = ["Camera", "CameraError", "Capture", "build_camera", "decode_qr", "jpeg_size", "read_upload", "encode_png"]
