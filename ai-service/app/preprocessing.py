from dataclasses import dataclass

import cv2
import numpy as np


@dataclass(frozen=True)
class ImageQuality:
    brightness: float
    blur_score: float
    reason: str | None = None


def preprocess(
    data: bytes, min_brightness: float = 30, min_blur_score: float = 12
) -> tuple[np.ndarray, ImageQuality]:
    """Decode, downscale and measure quality.

    The thresholds only reject an image that is unusable (near-black or
    motion-blurred beyond recognition). Ordinary hand-held shots score 40-60 on
    Laplacian variance, so a high gate would drop good photos before the vision
    model ever sees them. Tune with real captures via MIN_BRIGHTNESS /
    MIN_BLUR_SCORE.
    """
    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("OpenCV could not decode image")
    height, width = image.shape[:2]
    if max(height, width) > 1280:
        scale = 1280 / max(height, width)
        size = (max(1, round(width * scale)), max(1, round(height * scale)))
        image = cv2.resize(image, size, interpolation=cv2.INTER_AREA)

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    brightness = float(gray.mean())
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    reason = None
    if brightness < min_brightness:
        reason = "Image is too dark"
    elif blur_score < min_blur_score:
        reason = "Image is too blurry"
    return image, ImageQuality(brightness, blur_score, reason)
