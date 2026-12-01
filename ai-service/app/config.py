import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

V1_MAX_IMAGE_BYTES = 10 * 1024 * 1024


@dataclass(frozen=True)
class Settings:
    api_key: str = field(repr=False)
    mode: str = "mock"
    max_image_bytes: int = V1_MAX_IMAGE_BYTES
    yolo_model: str = "yolo26n.pt"
    gemini_key: str = field(default="", repr=False)
    gemini_model: str = "gemini-2.5-flash"
    # Tried in order when the primary model is rate-limited or unavailable.
    # Free-tier quotas are per model, so a fallback keeps inspection working.
    gemini_fallback_models: tuple[str, ...] = ()
    gemini_timeout_ms: int = 15_000
    gemini_attempts: int = 2
    min_brightness: float = 30.0
    min_blur_score: float = 12.0

    @classmethod
    def from_env(cls):
        load_dotenv()
        return cls(
            api_key=os.getenv("AI_SERVICE_API_KEY", ""),
            mode=os.getenv("AI_MODE", "mock"),
            yolo_model=os.getenv("YOLO_MODEL", "yolo26n.pt"),
            gemini_key=os.getenv("GEMINI_API_KEY", ""),
            gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
            gemini_fallback_models=tuple(
                name.strip()
                for name in os.getenv("GEMINI_FALLBACK_MODELS", "").split(",")
                if name.strip()
            ),
            gemini_timeout_ms=int(os.getenv("GEMINI_TIMEOUT_MS", "15000")),
            gemini_attempts=int(os.getenv("GEMINI_ATTEMPTS", "2")),
            min_brightness=float(os.getenv("MIN_BRIGHTNESS", "30")),
            min_blur_score=float(os.getenv("MIN_BLUR_SCORE", "12")),
            max_image_bytes=min(
                V1_MAX_IMAGE_BYTES, int(os.getenv("MAX_IMAGE_BYTES", V1_MAX_IMAGE_BYTES))
            ),
        )
