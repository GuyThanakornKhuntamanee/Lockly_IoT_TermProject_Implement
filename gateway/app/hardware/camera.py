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

# The browser preview is for framing only.  Keep it deliberately lightweight;
# the separate still capture below remains high-resolution for AI inspection.
PREVIEW_SIZE = (640, 360)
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

    def grab_for_scan(self) -> Capture:
        """A frame for reading a QR code held up to the camera."""
        return self.grab()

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
    """Picamera2 with two streams: high-res stills and a light preview.

    Focus is configurable: continuous/auto autofocus with an optional range, or a
    fixed LensPosition in dioptres (metres⁻¹): 2.7 ≈ 37 cm, 2.0 ≈ 50 cm, 5 ≈ 20 cm.
    """

    def __init__(self, settings) -> None:
        super().__init__()
        self._camera = None
        self._af_mode = getattr(settings, "camera_af_mode", "continuous")
        self._af_range = getattr(settings, "camera_af_range", "full")
        self._lens_position = float(getattr(settings, "camera_lens_position", 2.7))
        self._af_wait = max(0, int(getattr(settings, "camera_af_wait_ms", 500))) / 1000
        self._burst_frames = max(1, int(getattr(settings, "camera_burst_frames", 3)))
        self._burst_delay = max(0, int(getattr(settings, "camera_burst_delay_ms", 120))) / 1000
        self._controls = None
        self._scan_af = False  # continuous AF switched on by the QR scanner

    def _apply_focus(self, camera) -> None:
        try:
            from libcamera import controls  # noqa: PLC0415 - Pi only
        except ImportError:
            return
        self._controls = controls
        ranges = {"normal": "Normal", "macro": "Macro", "full": "Full"}
        try:
            camera.set_controls({"AfRange": getattr(controls.AfRangeEnum, ranges[self._af_range])})
        except Exception:  # noqa: BLE001 - older modules may not support AfRange
            pass
        modes = {"continuous": "Continuous", "auto": "Auto", "manual": "Manual"}
        camera.set_controls({"AfMode": getattr(controls.AfModeEnum, modes[self._af_mode])})
        if self._af_mode == "manual":
            camera.set_controls({"LensPosition": self._lens_position})
        else:
            try:
                camera.set_controls({"AfSpeed": controls.AfSpeedEnum.Fast})
            except Exception:  # noqa: BLE001
                pass

    def _focus_now(self) -> None:
        if self._camera is None or self._af_mode == "manual":
            return
        try:
            self._camera.autofocus_cycle()
        except Exception:  # noqa: BLE001 - fixed-focus modules have no AF
            return
        time.sleep(self._af_wait)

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
                main={"size": STILL_SIZE, "format": "XRGB8888"},
                lores={"size": PREVIEW_SIZE, "format": "YUV420"},
                display="lores",
            )
        )
        camera.start()
        self._camera = camera
        time.sleep(0.6)
        self._apply_focus(camera)
        self._focus_now()

    def set_focus(self, mode: str, lens_position: float | None = None) -> dict:
        """Runtime focus control for tuning on the rig (kiosk token required)."""
        if self._camera is None or self._controls is None:
            return {"applied": False, "reason": "camera not open"}
        controls = self._controls
        modes = {"continuous": "Continuous", "auto": "Auto", "manual": "Manual"}
        if mode not in modes:
            return {"applied": False, "reason": "mode must be continuous, auto or manual"}
        self._af_mode = mode
        self._camera.set_controls({"AfMode": getattr(controls.AfModeEnum, modes[mode])})
        if mode == "manual":
            if lens_position is None:
                return {"applied": False, "reason": "manual mode needs lens_position"}
            self._lens_position = max(0.0, min(10.0, float(lens_position)))
            self._camera.set_controls({"LensPosition": self._lens_position})
        else:
            self._focus_now()
        time.sleep(0.35)  # let the lens driver report the new position
        return {"applied": True, **self.focus_info()}

    def focus_info(self) -> dict:
        if self._camera is None:
            return {"source": "picamera", "open": False}
        meta = self._camera.capture_metadata()
        return {
            "source": "picamera",
            "open": True,
            "af_mode": self._af_mode,
            "af_range": self._af_range,
            "lens_position": meta.get("LensPosition"),
            "af_state": meta.get("AfState"),
            "focus_fom": meta.get("FocusFoM"),
            "exposure_us": meta.get("ExposureTime"),
            "gain": meta.get("AnalogueGain"),
        }

    def close(self) -> None:
        if self._camera is not None:
            self._camera.stop()
            self._camera.close()
            self._camera = None

    def grab_for_scan(self) -> Capture:
        """QR scanning: phones are held anywhere from ~15 to 50 cm, closer than
        the fixed inspection focus, and a dense code blurs out. Switch to
        continuous autofocus while the scan screen polls, and take a single
        frame (no burst) to keep each poll fast."""
        self.open()
        assert self._camera is not None
        if not self._scan_af and self._controls is not None:
            try:
                self._camera.set_controls({"AfMode": self._controls.AfModeEnum.Continuous})
                self._scan_af = True
            except Exception as exc:  # noqa: BLE001 - fixed-focus modules
                log.info("scan autofocus unavailable: %s", exc)
        frame = self._to_bgr(self._camera.capture_array("main"), "main")
        ok, buffer = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
        if not ok:
            raise CameraError("could not encode camera frame")
        return Capture(jpeg=buffer.tobytes(), width=frame.shape[1], height=frame.shape[0])

    def _restore_inspection_focus(self) -> None:
        """Undo the scanner's autofocus before an inspection still."""
        if not self._scan_af or self._camera is None:
            return
        self._scan_af = False
        try:
            self._apply_focus(self._camera)
            time.sleep(0.3)  # let the lens settle back to the configured position
        except Exception as exc:  # noqa: BLE001
            log.warning("could not restore inspection focus: %s", exc)

    def grab(self, size: tuple[int, int] = STILL_SIZE) -> Capture:
        self.open()
        assert self._camera is not None
        stream = "lores" if size == PREVIEW_SIZE else "main"
        if stream == "main":
            self._restore_inspection_focus()
        if stream == "main":
            self._focus_now()
            self._camera.capture_array("main")  # discard: first frame can be dark/unfocused
        if stream == "main" and self._burst_frames > 1:
            frame = self._sharpest_burst()
        else:
            frame = self._to_bgr(self._camera.capture_array(stream), stream)
        if (frame.shape[1], frame.shape[0]) != size:
            frame = cv2.resize(frame, size)
        # Preview frames cross the network continuously, so a smaller JPEG is
        # noticeably more responsive on a Raspberry Pi and Wi-Fi.  Inspection
        # captures retain the higher quality used by the AI pipeline.
        quality = 75 if stream == "lores" else 92
        ok, buffer = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
        if not ok:
            raise CameraError("could not encode camera frame")
        return Capture(jpeg=buffer.tobytes(), width=size[0], height=size[1])

    def _sharpest_burst(self) -> np.ndarray:
        """Hand-held items move; keep the sharpest frame instead of the first."""
        assert self._camera is not None
        best: np.ndarray | None = None
        best_score = -1.0
        for index in range(self._burst_frames):
            if index:
                time.sleep(self._burst_delay)
            frame = self._to_bgr(self._camera.capture_array("main"), "main")
            score = sharpness(frame)
            if score > best_score:
                best, best_score = frame, score
        log.info("burst kept frame with sharpness %.1f", best_score)
        assert best is not None
        return best

    @staticmethod
    def _to_bgr(array: np.ndarray, stream: str) -> np.ndarray:
        if stream == "lores":  # YUV420 -> BGR for JPEG
            return cv2.cvtColor(array, cv2.COLOR_YUV2BGR_I420)
        return cv2.cvtColor(array, cv2.COLOR_BGRA2BGR)


def build_camera(settings: Settings) -> Camera:
    if settings.camera_source == "picamera":
        return PiCamera(settings)
    if settings.camera_source == "webcam":
        return WebcamCamera()
    return MockCamera()


def sharpness(frame: np.ndarray) -> float:
    """Laplacian variance on a downscaled grey image; higher is sharper."""
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY) if frame.ndim == 3 else frame
    height, width = gray.shape[:2]
    if width > 640:
        scale = 640 / width
        gray = cv2.resize(gray, (640, max(1, round(height * scale))), interpolation=cv2.INTER_AREA)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def parse_crop(spec: str) -> tuple[float, float, float, float] | None:
    """Parse `x,y,w,h` fractions. Returns None when unset or unusable."""
    text = (spec or "").strip()
    if not text:
        return None
    try:
        parts = [float(value) for value in text.split(",")]
    except ValueError:
        log.warning("AI_CROP %r is not four numbers; sending the full frame", spec)
        return None
    if len(parts) != 4:
        log.warning("AI_CROP %r needs x,y,w,h; sending the full frame", spec)
        return None
    x, y, width, height = parts
    if width <= 0 or height <= 0:
        return None
    x = min(max(x, 0.0), 0.99)
    y = min(max(y, 0.0), 0.99)
    width = min(width, 1.0 - x)
    height = min(height, 1.0 - y)
    return (x, y, width, height)


def crop_jpeg(jpeg: bytes, rect: tuple[float, float, float, float]) -> bytes:
    """Crop the region the inspection should look at; falls back to the original."""
    array = np.frombuffer(jpeg, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        return jpeg
    x, y, width, height = rect
    top, left = int(image.shape[0] * y), int(image.shape[1] * x)
    bottom = min(image.shape[0], top + int(image.shape[0] * height))
    right = min(image.shape[1], left + int(image.shape[1] * width))
    if right - left < 64 or bottom - top < 64:
        log.warning("AI_CROP %r produced a tiny region; sending the full frame", rect)
        return jpeg
    ok, buffer = cv2.imencode(".jpg", image[top:bottom, left:right], [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    return buffer.tobytes() if ok else jpeg


def decode_qr(jpeg: bytes) -> str | None:
    array = np.frombuffer(jpeg, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        return None
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    # A QR on a phone screen is bright, low-contrast against the room and often
    # slightly soft; try a contrast-boosted copy and smaller scales, with both
    # OpenCV detectors, and stop at the first hit.
    enhanced = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
    images = [gray, enhanced]
    if max(gray.shape[:2]) > 900:
        for scale in (0.5, 0.75):
            images.append(cv2.resize(enhanced, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA))
    detectors = [cv2.QRCodeDetector()]
    if hasattr(cv2, "QRCodeDetectorAruco"):
        detectors.append(cv2.QRCodeDetectorAruco())
    for candidate in images:
        for detector in detectors:
            try:
                text, _points, _ = detector.detectAndDecode(candidate)
            except cv2.error:
                continue
            if text:
                return text
    return None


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


__all__ = ["Camera", "CameraError", "Capture", "build_camera", "decode_qr", "jpeg_size", "read_upload", "encode_png", "crop_jpeg", "parse_crop", "sharpness"]
