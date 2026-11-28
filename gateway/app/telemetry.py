"""Time-series telemetry: local InfluxDB 2.x writes and Flux queries.

Writes go through one background queue so a slow database never blocks the
sensor path. A failed write is logged and counted, never silently swapped for
a fake value.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Protocol

import requests

from .config import Settings

log = logging.getLogger(__name__)


def _escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace(" ", "\\ ").replace(",", "\\,").replace("=", "\\=")


def line_protocol(measurement: str, fields: dict[str, float | int | bool | str], tags: dict[str, str], ts: int | None = None) -> str:
    tag_part = "".join(f",{_escape(k)}={_escape(v)}" for k, v in sorted(tags.items()) if v != "")
    rendered = []
    for key, value in fields.items():
        if isinstance(value, bool):
            rendered.append(f"{key}={'true' if value else 'false'}")
        elif isinstance(value, int):
            rendered.append(f"{key}={value}i")
        elif isinstance(value, float):
            rendered.append(f"{key}={value!r}")
        else:
            rendered.append(f'{key}="{str(value)[:200]}"')
    stamp = ts if ts is not None else int(time.time())
    return f"{_escape(measurement)}{tag_part} {','.join(rendered)} {stamp}"


class Telemetry(Protocol):
    async def write(self, measurement: str, fields: dict, tags: dict) -> None: ...
    async def history(self, measurement: str, field: str, minutes: int, bucket_seconds: int = 30) -> list[dict]: ...
    async def healthy(self) -> bool: ...

    def failures(self) -> int: ...


class InfluxTelemetry:
    def __init__(self, settings: Settings, queue_size: int = 2000) -> None:
        self.url = settings.influx_url.rstrip("/")
        self.org = settings.influx_org
        self.bucket = settings.influx_bucket
        self.token = settings.influx_token
        self.queue: asyncio.Queue[str] = asyncio.Queue(maxsize=queue_size)
        self._failures = 0
        self._task: asyncio.Task | None = None

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Token {self.token}"}

    def _post(self, lines: list[str]) -> None:
        response = requests.post(
            f"{self.url}/api/v2/write",
            params={"org": self.org, "bucket": self.bucket, "precision": "s"},
            headers=self._headers(),
            data="\n".join(lines).encode(),
            timeout=10,
        )
        if response.status_code >= 300:
            raise RuntimeError(f"influx write {response.status_code}: {response.text[:200]}")

    async def start(self) -> None:
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._flush_loop())

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _flush_loop(self) -> None:
        while True:
            batch = [await self.queue.get()]
            deadline = time.monotonic() + 1.5
            while len(batch) < 100 and time.monotonic() < deadline:
                try:
                    batch.append(self.queue.get_nowait())
                except asyncio.QueueEmpty:
                    await asyncio.sleep(0.1)
            try:
                await asyncio.to_thread(self._post, batch)
            except Exception as exc:  # noqa: BLE001 - logged, never hidden
                self._failures += 1
                log.warning("influx batch dropped (%s lines): %s", len(batch), exc)

    async def write(self, measurement: str, fields: dict, tags: dict) -> None:
        try:
            self.queue.put_nowait(line_protocol(measurement, fields, tags))
        except asyncio.QueueFull:
            self._failures += 1
            log.warning("influx queue full, dropping %s sample", measurement)

    async def history(self, measurement: str, field: str, minutes: int, bucket_seconds: int = 30) -> list[dict]:
        flux = f'''
from(bucket: "{self.bucket}")
  |> range(start: -{minutes}m)
  |> filter(fn: (r) => r._measurement == "{measurement}" and r._field == "{field}")
  |> aggregateWindow(every: {bucket_seconds}s, fn: mean, createEmpty: false)
  |> sort(columns: ["_time"])
'''
        return await asyncio.to_thread(self._query_raw, flux)

    def _query_raw(self, flux: str) -> list[dict]:
        response = requests.post(
            f"{self.url}/api/v2/query",
            params={"org": self.org},
            headers={**self._headers(), "Content-Type": "application/vnd.flux", "Accept": "application/csv"},
            data=flux.encode(),
            timeout=15,
        )
        if response.status_code >= 300:
            raise RuntimeError(f"influx query {response.status_code}: {response.text[:200]}")
        return _parse_flux_csv(response.text)

    async def healthy(self) -> bool:
        def check() -> bool:
            response = requests.get(f"{self.url}/health", timeout=5)
            return response.status_code == 200

        try:
            return await asyncio.to_thread(check)
        except Exception:  # noqa: BLE001
            return False

    def failures(self) -> int:
        return self._failures


def _parse_flux_csv(text: str) -> list[dict]:
    import csv
    import io

    rows: list[dict] = []
    for row in csv.DictReader(io.StringIO(text)):
        value = row.get("_value")
        if value in (None, ""):
            continue
        try:
            parsed = float(value)
        except ValueError:
            continue
        rows.append({"time": row.get("_time"), "value": parsed, "field": row.get("_field")})
    return rows


class MemoryTelemetry:
    def __init__(self) -> None:
        self.rows: list[dict] = []
        self._failures = 0

    async def start(self) -> None: ...

    async def stop(self) -> None: ...

    async def write(self, measurement: str, fields: dict, tags: dict) -> None:
        self.rows.append({"measurement": measurement, "fields": fields, "tags": tags, "at": time.time()})

    async def history(self, measurement: str, field: str, minutes: int, bucket_seconds: int = 30) -> list[dict]:
        cutoff = time.time() - minutes * 60
        return [
            {"time": row["at"], "value": row["fields"][field], "field": field}
            for row in self.rows
            if row["measurement"] == measurement and field in row["fields"] and row["at"] >= cutoff
        ]

    async def healthy(self) -> bool:
        return True

    def failures(self) -> int:
        return self._failures
