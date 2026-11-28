"""Request/response schemas. Validation happens here, not in the browser."""

from typing import Literal

from pydantic import BaseModel, Field


class ErrorBody(BaseModel):
    error: str
    detail: str | None = None


class DepositStart(BaseModel):
    pass


class PinBody(BaseModel):
    pin: str = Field(pattern=r"^\d{6}$")


class SessionPin(BaseModel):
    pin: str = Field(pattern=r"^\d{6}$")
    confirm: str = Field(pattern=r"^\d{6}$")


class ClaimBody(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class VerifyPinBody(BaseModel):
    pin: str = Field(pattern=r"^\d{6}$")


class ShareBody(BaseModel):
    nickname: str = Field(min_length=1, max_length=40)
    ttl_minutes: int = Field(default=1440, ge=5, le=10080)


class AdminLogin(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class CommandBody(BaseModel):
    action: Literal["lock", "unlock", "beep"]


class PresenceBody(BaseModel):
    distance_cm: float | None = Field(default=None, ge=0, le=400)


class LightBody(BaseModel):
    raw_value: float | None = Field(default=None, ge=0, le=4095)


class FocusBody(BaseModel):
    mode: Literal["continuous", "auto", "manual"]
    lens_position: float | None = Field(default=None, ge=0, le=10)


class AiBody(BaseModel):
    outcome: Literal["allow", "reject", "uncertain", "timeout", "failure"]


class LockerBody(BaseModel):
    status: Literal["available", "maintenance"]


class InspectionResult(BaseModel):
    item_name: str
    detections: list[dict]
    risk_level: Literal["low", "medium", "high"]
    decision: Literal["allow", "reject", "uncertain"]
    reason: str
    processing_time_ms: int
