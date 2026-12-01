"""Settings loaded from the repo-root .env file."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

GATEWAY_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = GATEWAY_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_mode: Literal["mock", "real"] = "mock"
    log_level: str = "INFO"
    gateway_host: str = "127.0.0.1"
    gateway_port: int = 8000
    public_base_url: str = "http://127.0.0.1:8000"

    admin_username: str = "admin"
    admin_password: str = "change-me"
    admin_session_secret: str = "change-me"
    kiosk_token: str = "change-me"
    internal_api_key: str = "change-me"
    pin_pepper: str = "change-me"

    mqtt_host: str = "127.0.0.1"
    mqtt_port: int = 1883
    mqtt_client_id: str = "gateway-01"
    mqtt_username: str = "gateway"
    mqtt_password: str = ""
    locker_id: str = "01"
    gateway_id: str = "01"
    mqtt_ack_timeout_seconds: float = 6.0
    mqtt_stale_seconds: float = 15.0

    ai_service_url: str = "http://127.0.0.1:8001"
    ai_service_api_key: str = ""
    ai_timeout_seconds: float = 30.0

    firebase_credentials: str = "secrets/firebase-service-account.json"
    firebase_db_url: str = ""

    influx_url: str = "http://127.0.0.1:8086"
    influx_token: str = ""
    influx_org: str = "lockly"
    influx_bucket: str = "lockly_telemetry"

    camera_source: Literal["mock", "webcam", "picamera"] = "mock"
    camera_af_mode: Literal["continuous", "auto", "manual"] = "continuous"
    camera_af_range: Literal["normal", "macro", "full"] = "full"
    camera_lens_position: float = 2.7
    camera_af_wait_ms: int = 500
    camera_burst_frames: int = 3
    camera_burst_delay_ms: int = 120
    ai_crop: str = ""  # "x,y,w,h" as fractions of the frame, e.g. "0.15,0.45,0.7,0.5"
    max_inspection_attempts: int = 3
    presence_source: Literal["mock", "gpio"] = "mock"
    light_source: Literal["mock", "uart"] = "mock"
    usb_lighting_mode: Literal["screen_only", "usb_power"] = "screen_only"
    usb_hub_location: str = "1"
    usb_hub_port: str = "2"
    # uhubctl lives in /usr/sbin (not on the service user's PATH) and needs root.
    uhubctl_path: str = "/usr/sbin/uhubctl"
    uhubctl_sudo: bool = True
    # Automatic USB lamp control from the KY-018 level (0 = dark, 100 = bright).
    # Two thresholds (hysteresis) so the lamp lighting the sensor cannot make it
    # flicker; each change must hold for usb_light_hold_seconds.
    usb_light_auto: bool = False
    usb_light_on_below: float = 35.0
    usb_light_off_above: float = 45.0
    usb_light_hold_seconds: float = 3.0
    serial_port: str = ""
    serial_baud: int = 115200
    light_invert: bool = False
    light_raw_min: float = 0.0
    light_raw_max: float = 4095.0
    pi_trigger_pin: int = 23
    pi_echo_pin: int = 24
    presence_distance_cm: float = 100.0
    presence_debounce_ms: int = 600
    presence_idle_seconds: int = 60
    low_light_threshold: float = 35.0
    screen_flash_max_ms: int = 1200
    screen_flash_settle_ms: int = 700

    pricing_base_fee_thb: float = 10.0
    pricing_rate_thb_per_kg_hour: float = 5.0
    max_weight_kg: float = 5.0
    min_item_weight_kg: float = 0.05
    weight_stable_window: int = 5
    weight_stable_tolerance_kg: float = 0.03
    # Anti-tamper check right before the deposit lock: the stable weight then
    # must match the recorded weight within max(kg, pct% of recorded).
    lock_weight_tolerance_kg: float = 0.1
    lock_weight_tolerance_pct: float = 10.0
    # A deposit that never unlocked the door (photo / AI result) and sees no
    # action for this long is cancelled so the locker becomes available again.
    reservation_idle_seconds: int = 180
    pin_max_attempts: int = 5
    pin_lockout_seconds: int = 30
    pickup_token_ttl_seconds: int = 120
    payment_session_ttl_seconds: int = 300
    claim_token_ttl_minutes: int = 60

    @property
    def locker(self) -> str:
        return self.locker_id

    @property
    def firebase_credentials_path(self) -> Path:
        path = Path(self.firebase_credentials)
        return path if path.is_absolute() else REPO_ROOT / path


@lru_cache
def get_settings() -> Settings:
    return Settings()
