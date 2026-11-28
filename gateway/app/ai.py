"""AI inspection client and its explicit simulator.

Real mode calls the AI service and is fail-closed: a timeout, transport error or
invalid body raises, and the deposit cannot unlock. Mock mode uses the
simulator, and every record is tagged `source: simulated`.
"""

from __future__ import annotations

import asyncio
import logging
import time

import httpx

from .config import Settings
from .models import InspectionResult

log = logging.getLogger(__name__)


class AiUnavailable(RuntimeError):
    """No usable decision. The caller must not unlock."""


class AiSimulator:
    source = "simulated"

    def __init__(self) -> None:
        self.outcome = "allow"

    def set_outcome(self, outcome: str) -> None:
        if outcome not in {"allow", "reject", "uncertain", "timeout", "failure"}:
            raise ValueError(f"unknown outcome {outcome}")
        self.outcome = outcome

    async def inspect(self, jpeg: bytes) -> dict:
        started = time.perf_counter()
        if self.outcome == "timeout":
            await asyncio.sleep(0.2)
            raise AiUnavailable("simulated timeout")
        if self.outcome == "failure":
            raise AiUnavailable("simulated service failure")
        await asyncio.sleep(0.15)
        decision = {"allow": "allow", "reject": "reject", "uncertain": "uncertain"}[self.outcome]
        name = {"allow": "Backpack", "reject": "Aerosol can", "uncertain": "Unclear item"}[decision]
        return {
            "item_name": name,
            "detections": [{"class": name.lower(), "confidence": 0.92 if decision == "allow" else 0.55}],
            "risk_level": "low" if decision == "allow" else "high",
            "decision": decision,
            "reason": f"Simulated {decision} result; not a real model verdict.",
            "processing_time_ms": int((time.perf_counter() - started) * 1000) + 150,
            "source": self.source,
        }


class AiClient:
    source = "ai-service"

    def __init__(self, settings: Settings) -> None:
        self.url = settings.ai_service_url.rstrip("/")
        self.key = settings.ai_service_api_key
        self.timeout = settings.ai_timeout_seconds

    async def inspect(self, jpeg: bytes) -> dict:
        started = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(
                    f"{self.url}/api/v1/inspect",
                    headers={"x-api-key": self.key},
                    files={"image": ("capture.jpg", jpeg, "image/jpeg")},
                )
        except httpx.HTTPError as exc:
            raise AiUnavailable(f"ai transport: {exc}") from exc
        if response.status_code != 200:
            raise AiUnavailable(f"ai service {response.status_code}: {response.text[:200]}")
        try:
            parsed = InspectionResult.model_validate(response.json())
        except Exception as exc:  # noqa: BLE001 - pydantic validation
            raise AiUnavailable(f"ai contract violation: {exc}") from exc
        elapsed = int((time.perf_counter() - started) * 1000)
        return {**parsed.model_dump(), "source": self.source, "latency_ms": elapsed}

    async def healthy(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=3) as client:
                response = await client.get(f"{self.url}/health")
            return response.status_code == 200
        except httpx.HTTPError:
            return False


def build_ai(settings: Settings) -> AiClient | AiSimulator:
    return AiSimulator() if settings.app_mode == "mock" else AiClient(settings)
