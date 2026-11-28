"""Focus sweep for the Pi Camera Module 3.

Runs autofocus, reports what it chose, then measures sharpness at fixed lens
positions so a stable position can be configured for the locker.

Usage (on the Pi, gateway venv): python pi_focus_sweep.py
"""

import time

import cv2
import numpy as np
from libcamera import controls
from picamera2 import Picamera2

STILL = (1640, 1232)


def sharpness(frame: np.ndarray) -> float:
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def main() -> None:
    camera = Picamera2()
    camera.configure(
        camera.create_video_configuration(
            main={"size": STILL, "format": "XBGR8888"},
            lores={"size": (960, 540), "format": "YUV420"},
            display="lores",
        )
    )
    camera.start()
    time.sleep(0.8)

    print("af modes:", list(controls.AfModeEnum.__members__))
    print("af ranges:", list(controls.AfRangeEnum.__members__))

    camera.set_controls({"AfMode": controls.AfModeEnum.Continuous, "AfSpeed": controls.AfSpeedEnum.Fast})
    try:
        camera.set_controls({"AfRange": controls.AfRangeEnum.Full})
    except Exception as exc:  # noqa: BLE001
        print("AfRange unsupported:", exc)

    for _ in range(12):
        time.sleep(0.5)
        meta = camera.capture_metadata()
        print(
            "auto: lens=%.2f state=%s fom=%s exp=%s gain=%.1f"
            % (
                meta.get("LensPosition", -1),
                meta.get("AfState"),
                meta.get("FocusFoM"),
                meta.get("ExposureTime"),
                meta.get("AnalogueGain", 0),
            )
        )
        if meta.get("AfState") == 2:  # focused
            break

    frame = cv2.cvtColor(camera.capture_array("main"), cv2.COLOR_BGRA2BGR)
    print("auto sharpness: %.1f" % sharpness(frame))

    camera.set_controls({"AfMode": controls.AfModeEnum.Manual})
    for position in (0.0, 0.5, 1.0, 2.0, 3.0, 5.0, 7.5, 10.0):
        camera.set_controls({"LensPosition": position})
        time.sleep(0.9)
        frame = cv2.cvtColor(camera.capture_array("main"), cv2.COLOR_BGRA2BGR)
        print("lens %.1f -> sharpness %.1f" % (position, sharpness(frame)))

    camera.stop()
    camera.close()


if __name__ == "__main__":
    main()
