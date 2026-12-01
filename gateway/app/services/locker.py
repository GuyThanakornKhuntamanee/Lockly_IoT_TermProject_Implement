"""Locker lifecycle: deposit, retrieval, access, billing, payment and recovery.

One physical locker, one in-process gateway worker, one mutation lock. Every
hardware-dependent transition waits for evidence; absence of evidence is
`recovery_required`, never success.
"""

from __future__ import annotations

import asyncio
import logging
import secrets
import statistics
import time
from pathlib import Path
from typing import Any, Callable

from ..ai import AiSimulator, AiUnavailable
from ..config import Settings
from ..events import Event, EventBus
from ..hardware.camera import Camera, Capture, crop_jpeg, parse_crop
from ..hardware.lighting import UsbLights
from ..mqtt import CommandRejected, CommandTimeout, MqttLink
from ..pricing import Pricing, summarize
from ..security import hash_pin, hash_token, new_token, sign, unsign, verify_pin
from ..state import Registry
from ..store import Store
from ..telemetry import Telemetry

log = logging.getLogger(__name__)

LOCKER = "01"


class DomainError(RuntimeError):
    """Refusal with an HTTP status the API can map 1:1."""

    def __init__(self, status_code: int, error: str, detail: str | None = None) -> None:
        super().__init__(error)
        self.status_code = status_code
        self.error = error
        self.detail = detail


class WeightNotStable(DomainError):
    def __init__(self, detail: str) -> None:
        super().__init__(409, "weight_not_stable", detail)


class LockerService:
    def __init__(
        self,
        settings: Settings,
        store: Store,
        telemetry: Telemetry,
        registry: Registry,
        bus: EventBus,
        mqtt: MqttLink,
        camera: Camera,
        ai: Any,
        usb_lights: UsbLights,
        captures_dir: Path,
    ) -> None:
        self.settings = settings
        self.store = store
        self.telemetry = telemetry
        self.registry = registry
        self.bus = bus
        self.mqtt = mqtt
        self.camera = camera
        self.ai = ai
        self.usb_lights = usb_lights
        self.captures_dir = captures_dir
        self.lock = asyncio.Lock()
        self.pricing = Pricing(
            base_fee_satang=int(settings.pricing_base_fee_thb * 100),
            rate_satang_per_kg_hour=int(settings.pricing_rate_thb_per_kg_hour * 100),
            max_weight_kg=settings.max_weight_kg,
        )
        self.locker: dict = {}
        self.active_tx: dict | None = None
        self.last_quote: dict | None = None

    # ------------------------------------------------------------------ boot
    async def load(self) -> None:
        locker = await asyncio.to_thread(self.store.get, f"lockers/{LOCKER}")
        if not locker:
            locker = {"id": LOCKER, "status": "available", "active_tx": None, "updated_at": time.time()}
            await asyncio.to_thread(self.store.put, f"lockers/{LOCKER}", locker)
        self.locker = locker
        if locker.get("active_tx"):
            tx = await asyncio.to_thread(self.store.get, f"transactions/{locker['active_tx']}")
            if tx and tx.get("status") not in {"completed", "cancelled"}:
                self.active_tx = tx
        log.info("locker %s status=%s active_tx=%s", LOCKER, locker["status"], locker.get("active_tx"))

    async def _save_locker(self, **changes: Any) -> None:
        self.locker.update(changes, updated_at=time.time())
        await asyncio.to_thread(self.store.put, f"lockers/{LOCKER}", self.locker)
        await self._emit("locker.updated", "kiosk", self.locker_public())
        await self._emit("locker.updated", "admin", self.locker)

    async def _save_tx(self, tx: dict) -> None:
        tx["updated_at"] = time.time()
        await asyncio.to_thread(self.store.put, f"transactions/{tx['id']}", tx)
        if self.active_tx and self.active_tx["id"] == tx["id"]:
            self.active_tx = tx
        await self._emit("tx.updated", "kiosk", self.tx_public(tx))
        await self._emit("tx.updated", f"owner:{tx['id']}", self.tx_owner(tx))
        await self._emit("tx.updated", "admin", self.tx_admin(tx))

    async def _emit(self, kind: str, scope: str, data: dict) -> None:
        await self.bus.publish(Event(kind, scope, data))

    # ------------------------------------------------------------- projection
    def locker_public(self) -> dict:
        return {
            "id": LOCKER,
            "status": self.locker.get("status", "unavailable"),
            "active_tx": self.locker.get("active_tx"),
        }

    def tx_public(self, tx: dict) -> dict:
        return {
            "id": tx["id"],
            "flow": tx["flow"],
            "status": tx["status"],
            "locker_id": tx["locker_id"],
            "created_at": tx["created_at"],
            # Only a yes/no, so the kiosk can swap its claim QR for "claimed".
            "claimed": bool((tx.get("owner") or {}).get("claimed_at")),
            # The weight recorded at deposit (not sensitive) so review, claim,
            # billing and receipt screens all show the same stored value.
            "weight_kg": (tx.get("item") or {}).get("weight_kg"),
            "deposit_at": tx.get("deposit_at"),
        }

    def tx_owner(self, tx: dict) -> dict:
        return {
            **self.tx_public(tx),
            "item": tx.get("item"),
            "deposit_at": tx.get("deposit_at"),
            "pricing": tx.get("pricing"),
            "payment": self._payment_public(tx.get("payment")),
        }

    def tx_admin(self, tx: dict) -> dict:
        return {
            **tx,
            "payment": self._payment_public(tx.get("payment")),
            "owner": {k: v for k, v in (tx.get("owner") or {}).items() if not k.endswith("_hash")},
        }

    @staticmethod
    def _payment_public(payment: dict | None) -> dict | None:
        if not payment:
            return None
        return {k: v for k, v in payment.items() if k not in {"session_token"}}

    def sensors_snapshot(self) -> dict:
        return {
            **self.registry.snapshot(self.settings.mqtt_stale_seconds),
            "node": {
                "online": self.registry.node.online(self.settings.mqtt_stale_seconds),
                "lock_state": self.registry.node.lock_state,
                "last_seen": self.registry.node.last_seen,
            },
            "mqtt": {"connected": self.mqtt.connected, "error": self.mqtt.last_error},
        }

    # ------------------------------------------------------------------ utils
    async def _next_tx_id(self) -> str:
        counter = await asyncio.to_thread(self.store.get, "counters/tx")
        value = int(counter or 128) + 1
        await asyncio.to_thread(self.store.put, "counters/tx", value)
        return f"LK-{value:06d}"

    # Pre-unlock states only: the door never opened, so nothing can be inside.
    ABANDONABLE = {"reserved", "inspecting", "inspection_failed", "ready_to_unlock"}

    async def release_stale_reservation(self, now: float | None = None) -> str | None:
        """Cancel an abandoned deposit that never unlocked the locker."""
        now = now or time.time()
        tx = self.active_tx
        if not tx or tx.get("flow") != "deposit" or tx.get("status") not in self.ABANDONABLE:
            return None
        if tx.get("unlocked_at") or tx.get("deposit_at"):
            return None
        events = tx.get("events") or [{}]
        last = max(tx.get("updated_at") or 0, tx.get("created_at") or 0, events[-1].get("at") or 0)
        if now - last < self.settings.reservation_idle_seconds:
            return None
        tx_id = tx["id"]
        await self.cancel_deposit(tx_id)
        log.info("released abandoned reservation %s (%s, idle %.0f s)", tx_id, tx.get("status"), now - last)
        return tx_id

    async def _incident(self, kind: str, severity: str, detail: str, tx_id: str | None = None) -> None:
        incident_id = f"INC-{int(time.time() * 1000)}"
        incident = {
            "id": incident_id,
            "kind": kind,
            "severity": severity,
            "detail": detail,
            "tx_id": tx_id,
            "at": time.time(),
            "resolved_at": None,
        }
        await asyncio.to_thread(self.store.put, f"incidents/{incident_id}", incident)
        await self._emit("alert", "admin", incident)

    def _require_ai_allowed(self, tx: dict) -> None:
        inspection = (tx.get("item") or {}).get("ai") or {}
        if inspection.get("decision") != "allow" or inspection.get("source") == "unavailable":
            raise DomainError(409, "inspection_required", "AI inspection must pass before unlocking")

    async def _command(self, action: str, tx_id: str | None = None) -> dict:
        try:
            return await self.mqtt.send(action)
        except CommandTimeout as exc:
            await self._enter_recovery(tx_id, f"{action} acknowledgement timed out")
            raise DomainError(504, "command_timeout", "Actuator status was not confirmed") from exc
        except CommandRejected as exc:
            raise DomainError(409, "command_rejected", str(exc)) from exc

    async def _enter_recovery(self, tx_id: str | None, detail: str) -> None:
        self.registry.node.lock_state = "unknown"
        await self._save_locker(status="recovery_required")
        if tx_id and self.active_tx and self.active_tx["id"] == tx_id:
            self.active_tx["status"] = "recovery_required"
            self.active_tx.setdefault("events", []).append({"at": time.time(), "type": "recovery", "detail": detail})
            await self._save_tx(self.active_tx)
        await self._incident("command_unconfirmed", "high", detail, tx_id)
        await self._emit("recovery.updated", "admin", {"detail": detail, "tx_id": tx_id})

    # --------------------------------------------------------------- deposit
    async def start_deposit(self) -> dict:
        async with self.lock:
            if self.locker.get("status") != "available":
                raise DomainError(409, "locker_unavailable", f"Locker is {self.locker.get('status')}")
            if self.active_tx:
                raise DomainError(409, "locker_busy", "Another storage transaction is active")
            tx = {
                "id": await self._next_tx_id(),
                "locker_id": LOCKER,
                "flow": "deposit",
                "status": "reserved",
                "created_at": time.time(),
                "pricing": self.pricing.snapshot(),
                "events": [{"at": time.time(), "type": "reserved", "detail": "locker reserved"}],
                "source": "simulated" if self.settings.app_mode == "mock" else "real",
            }
            await self._save_tx(tx)
            self.active_tx = tx
            await self._save_locker(status="reserved", active_tx=tx["id"])
            await self.telemetry.write("tx_event", {"step": 1}, {"locker_id": LOCKER, "event": "reserved"})
            return tx

    async def inspect_item(self, tx_id: str, jpeg: bytes) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] not in {"reserved", "inspection_failed", "ready_to_unlock"}:
                raise DomainError(409, "invalid_state", tx["status"])
            attempts = sum(1 for event in tx.get("events", []) if event.get("type") == "inspection") + 1
            tx["status"] = "inspecting"
            await self._save_tx(tx)
            rect = parse_crop(self.settings.ai_crop)
            inspected = crop_jpeg(jpeg, rect) if rect else jpeg
            self.captures_dir.mkdir(parents=True, exist_ok=True)
            capture_name = f"{tx_id}-{int(time.time())}.jpg"
            (self.captures_dir / capture_name).write_bytes(inspected)
            try:
                result = await self.ai.inspect(inspected)
            except AiUnavailable as exc:
                result = {
                    "item_name": None,
                    "detections": [],
                    "risk_level": "high",
                    "decision": "uncertain",
                    "reason": f"Inspection unavailable: {exc}",
                    "processing_time_ms": 0,
                    "source": "unavailable",
                }
            inspection_id = f"IN-{int(time.time() * 1000)}"
            decision = result["decision"]
            retryable = decision == "uncertain" and attempts < self.settings.max_inspection_attempts
            inspection = {
                "id": inspection_id,
                "tx_id": tx_id,
                "capture": capture_name,
                "crop": list(rect) if rect else None,
                "attempt": attempts,
                "retryable": retryable,
                **result,
                "at": time.time(),
            }
            await asyncio.to_thread(self.store.put, f"inspections/{inspection_id}", inspection)
            await self._emit("inspection.updated", "kiosk", {k: v for k, v in inspection.items() if k != "capture"})
            await self._emit("inspection.updated", "admin", inspection)
            tx["item"] = {
                "name": result.get("item_name"),
                "ai": {k: result[k] for k in ("decision", "risk_level", "reason", "processing_time_ms", "source", "detections")},
                "image": capture_name,
                "weight_kg": None,
            }
            tx["inspection_id"] = inspection_id
            tx["status"] = "ready_to_unlock" if result["decision"] == "allow" else "inspection_failed"
            tx.setdefault("events", []).append(
                {"at": time.time(), "type": "inspection", "detail": f"{result['decision']} (attempt {attempts})"}
            )
            await self._save_tx(tx)
            return inspection

    async def unlock_for_deposit(self, tx_id: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] not in {"ready_to_unlock", "inspection_failed"}:
                raise DomainError(409, "invalid_state", tx["status"])
            self._require_ai_allowed(tx)
            if not self.registry.node.online(self.settings.mqtt_stale_seconds):
                raise DomainError(503, "node_offline", "Locker node is not publishing")
            result = await self._command("unlock", tx_id)
            tx["status"] = "awaiting_placement"
            tx["unlocked_at"] = time.time()
            tx.setdefault("events", []).append({"at": time.time(), "type": "unlocked", "detail": "deposit"})
            await self._save_tx(tx)
            return result

    async def measure_deposit(self, tx_id: str) -> dict:
        tx = self._get_tx(tx_id)
        if tx["status"] != "awaiting_placement":
            raise DomainError(409, "invalid_state", tx["status"])
        weight = await self._wait_stable_weight(
            lambda w: self.settings.min_item_weight_kg <= w <= self.settings.max_weight_kg,
            timeout=25,
            message="Place the item and keep the locker still",
        )
        async with self.lock:
            tx = self._get_tx(tx_id)
            tx["item"]["weight_kg"] = weight
            tx["status"] = "awaiting_confirm"
            await self._save_tx(tx)
        return {"weight_kg": weight}

    async def confirm_deposit(self, tx_id: str, pin: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] == "awaiting_closure":
                owner = tx.get("owner") or {}
                if not verify_pin(pin, owner.get("pin_hash", ""), self.settings.pin_pepper):
                    raise DomainError(409, "pin_mismatch", "PIN does not match the pending deposit")
                claim = tx.get("claim_token")
                if not claim:
                    raise DomainError(409, "claim_unavailable", "Pending claim token is unavailable")
                recovery = secrets.token_hex(4).upper()
                owner["recovery_hash"] = hash_token(recovery, self.settings.pin_pepper)
                await self._save_tx(tx)
                return {"claim_token": claim, "recovery_code": recovery}
            if tx["status"] != "awaiting_confirm":
                raise DomainError(409, "invalid_state", tx["status"])
            claim = new_token(24)
            recovery = secrets.token_hex(4).upper()
            tx["owner"] = {
                "pin_hash": hash_pin(pin, self.settings.pin_pepper),
                "claim_hash": hash_token(claim, self.settings.pin_pepper),
                "recovery_hash": hash_token(recovery, self.settings.pin_pepper),
                "claimed_at": None,
                "pin_attempts": 0,
                "pin_locked_until": 0,
            }
            tx["status"] = "awaiting_closure"
            tx["claim_token"] = claim  # returned once to the kiosk, never re-read from storage
            await self._save_tx(tx)
            return {"claim_token": claim, "recovery_code": recovery}

    def lock_weight_allowance(self, recorded_kg: float) -> float:
        return max(
            self.settings.lock_weight_tolerance_kg,
            recorded_kg * self.settings.lock_weight_tolerance_pct / 100.0,
        )

    async def lock_after_deposit(self, tx_id: str) -> dict:
        tx = self._get_tx(tx_id)
        if tx["status"] == "awaiting_closure":
            # Re-weigh before locking: the fee is billed on the recorded weight,
            # so adding/removing things after "confirm weight" must not pass.
            recorded = float((tx.get("item") or {}).get("weight_kg") or 0.0)
            current = await self._wait_stable_weight(
                lambda w: True, timeout=8,
                message="Keep the locker still so the weight can be re-checked before locking",
            )
            allowance = self.lock_weight_allowance(recorded)
            if abs(current - recorded) > allowance:
                async with self.lock:
                    tx = self._get_tx(tx_id)
                    if tx["status"] == "awaiting_closure":
                        # Back to weighing: new weight, new PIN, new claim token.
                        tx["status"] = "awaiting_placement"
                        tx["item"]["weight_kg"] = None
                        tx.pop("owner", None)
                        tx.pop("claim_token", None)
                        tx["weight_mismatch_count"] = int(tx.get("weight_mismatch_count", 0)) + 1
                        tx.setdefault("events", []).append({
                            "at": time.time(), "type": "weight_changed",
                            "detail": f"recorded {recorded:.3f} kg, before lock {current:.3f} kg",
                        })
                        await self._save_tx(tx)
                        await self._incident(
                            "weight_changed_before_lock", "medium",
                            f"Weight changed after confirmation: {recorded:.2f} kg -> {current:.2f} kg "
                            f"(allowed +/-{allowance:.2f} kg)", tx_id,
                        )
                raise DomainError(
                    409, "weight_changed",
                    f"Weight changed from {recorded:.2f} kg to {current:.2f} kg after confirmation",
                )
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] != "awaiting_closure":
                raise DomainError(409, "invalid_state", tx["status"])
            result = await self._command("lock", tx_id)
            tx["status"] = "active"
            tx["deposit_at"] = time.time()
            tx.setdefault("events", []).append({"at": time.time(), "type": "stored", "detail": "active storage"})
            await self._save_tx(tx)
            await self._save_locker(status="in_use", active_tx=tx["id"])
            claim = tx.pop("claim_token", None)
            await self._save_tx(tx)
            return {
                "result": result,
                "claim_token": claim,
                "claim_url": f"{self.settings.public_base_url}/claim?t={claim}" if claim else None,
            }

    async def cancel_deposit(self, tx_id: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            # Once locked in (deposit_at), the item is stored property: retrieval
            # states (retrieval_quoted, payment_pending, ...) are not cancellable.
            if tx["status"] in {"active", "completed", "cancelled"} or tx.get("deposit_at"):
                raise DomainError(409, "invalid_state", tx["status"])
            unlocked = bool(tx.get("unlocked_at"))
            if unlocked:
                await self._command("lock", tx_id)
            tx["status"] = "cancelled"
            tx.setdefault("events", []).append({"at": time.time(), "type": "cancelled", "detail": ""})
            await self._save_tx(tx)
            self.active_tx = None
            # A lock acknowledgement is not a door state. After an unlock the locker is
            # only reusable when a fresh weight reading proves it is empty.
            if unlocked and not self._locker_empty():
                await self._save_locker(status="recovery_required", active_tx=None)
                await self._incident(
                    "cancel_after_unlock", "high",
                    "Deposit cancelled after unlock; locker emptiness is unconfirmed", tx_id,
                )
            else:
                await self._save_locker(status="available", active_tx=None)
            return tx

    def _locker_empty(self) -> bool:
        reading = self.registry.get("weight", self.settings.mqtt_stale_seconds)
        if not reading or reading.get("stale"):
            return False
        value = reading.get("value")
        return isinstance(value, (int, float)) and value < self.settings.min_item_weight_kg

    # ------------------------------------------------------------- retrieval
    def _get_tx(self, tx_id: str) -> dict:
        if self.active_tx and self.active_tx["id"] == tx_id:
            return self.active_tx
        raise DomainError(404, "tx_not_found", tx_id)

    def _find_active(self) -> dict:
        if not self.active_tx or self.active_tx.get("status") != "active":
            raise DomainError(409, "no_active_storage", "No stored item to retrieve")
        return self.active_tx

    async def pickup_token(self, tx_id: str) -> str:
        tx = self._get_tx(tx_id)
        if tx["status"] != "active":
            raise DomainError(409, "invalid_state", tx["status"])
        return sign({"tx": tx_id, "scope": "pickup"}, self.settings.admin_session_secret,
                    self.settings.pickup_token_ttl_seconds)

    async def scan_pickup(self, token: str) -> dict:
        payload = unsign(token, self.settings.admin_session_secret)
        if not payload or payload.get("scope") != "pickup":
            raise DomainError(401, "invalid_pickup_token", "QR code is invalid or expired")
        tx = await asyncio.to_thread(self.store.get, f"transactions/{payload['tx']}")
        if not tx or tx["status"] != "active":
            raise DomainError(409, "invalid_state", "Storage is not retrievable")
        if not self.active_tx or self.active_tx["id"] != tx["id"]:
            self.active_tx = tx
        return self.tx_public(tx)

    async def verify_pin(self, tx_id: str, pin: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] != "active":
                raise DomainError(409, "invalid_state", tx["status"])
            owner = tx.get("owner") or {}
            if owner.get("pin_locked_until", 0) > time.time():
                wait = int(owner["pin_locked_until"] - time.time())
                raise DomainError(429, "pin_locked", f"Try again in {wait}s")
            if not verify_pin(pin, owner.get("pin_hash", ""), self.settings.pin_pepper):
                owner["pin_attempts"] = int(owner.get("pin_attempts", 0)) + 1
                if owner["pin_attempts"] >= self.settings.pin_max_attempts:
                    owner["pin_attempts"] = 0
                    owner["pin_locked_until"] = time.time() + self.settings.pin_lockout_seconds
                tx["owner"] = owner
                await self._save_tx(tx)
                remaining = self.settings.pin_max_attempts - owner["pin_attempts"]
                raise DomainError(401, "pin_incorrect", f"{remaining} attempts left")
            owner["pin_attempts"] = 0
            owner["verified_at"] = time.time()
            tx["owner"] = owner
            tx["status"] = "retrieval_quoted"
            tx["retrieval_started_at"] = time.time()
            await self._save_tx(tx)
            return self.quote(tx["id"])

    def quote(self, tx_id: str) -> dict:
        tx = self._get_tx(tx_id)
        if not tx.get("deposit_at"):
            raise DomainError(409, "invalid_state", "Storage has no deposit time")
        elapsed = max(0.0, time.time() - tx["deposit_at"])
        pricing = Pricing(**tx["pricing"])
        quote = summarize(pricing, tx["item"]["weight_kg"], elapsed)
        self.last_quote = {**quote, "tx_id": tx_id, "created_at": time.time()}
        return {**quote, "tx_id": tx_id, "elapsed_seconds": int(elapsed)}

    async def create_payment(self, tx_id: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] in {"paid", "awaiting_removal"}:
                return self._payment_public(tx.get("payment")) or {}
            if tx["status"] != "retrieval_quoted":
                raise DomainError(409, "invalid_state", tx["status"])
            quote = self.quote(tx_id)
            amount = quote["amount_satang"]
            existing = tx.get("payment")
            if existing and existing["status"] == "pending" and existing["amount_satang"] == amount and existing["expires_at"] > time.time():
                return {**self._payment_public(existing), "checkout_url": self._checkout_url(existing["id"]), "quote": quote}
            session = {
                "id": f"PAY-{secrets.token_hex(6).upper()}",
                "tx_id": tx_id,
                "amount_satang": amount,
                "billable_minutes": quote["billable_minutes"],
                "status": "pending",
                "method": "simulated",
                "created_at": time.time(),
                "expires_at": time.time() + self.settings.payment_session_ttl_seconds,
                "paid_at": None,
            }
            tx["payment"] = session
            tx["status"] = "payment_pending"
            await self._save_tx(tx)
            await asyncio.to_thread(self.store.put, f"payments/{session['id']}", session)
            await self._emit("payment.updated", f"owner:{tx_id}", session)
            return {**self._payment_public(session), "checkout_url": self._checkout_url(session["id"]), "quote": quote}

    def _checkout_url(self, session_id: str) -> str:
        return f"{self.settings.public_base_url}/pay?session={session_id}"

    async def confirm_payment(self, session_id: str, expected_amount: int | None = None) -> dict:
        async with self.lock:
            session = await asyncio.to_thread(self.store.get, f"payments/{session_id}")
            if not session:
                raise DomainError(404, "payment_not_found", session_id)
            if session["status"] == "paid":
                return session  # idempotent
            if session["expires_at"] < time.time():
                session["status"] = "expired"
                await asyncio.to_thread(self.store.put, f"payments/{session_id}", session)
                raise DomainError(410, "payment_expired", "Session expired, request a new quote")
            if expected_amount is not None and expected_amount != session["amount_satang"]:
                raise DomainError(400, "amount_mismatch", "Amount does not match the quote")
            tx = self._get_tx(session["tx_id"])
            session["status"] = "paid"
            session["paid_at"] = time.time()
            tx["payment"] = session
            tx["status"] = "paid"
            tx.setdefault("events", []).append({"at": time.time(), "type": "paid", "detail": session["id"]})
            await asyncio.to_thread(self.store.put, f"payments/{session_id}", session)
            await self._save_tx(tx)
            await self._emit("payment.updated", "kiosk", self._payment_public(session))
            return session

    async def unlock_for_retrieval(self, tx_id: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] not in {"paid", "payment_pending"}:
                raise DomainError(409, "invalid_state", tx["status"])
            payment = tx.get("payment") or {}
            if payment.get("status") != "paid":
                raise DomainError(402, "payment_required", "Payment is not confirmed")
            result = await self._command("unlock", tx_id)
            tx["status"] = "awaiting_removal"
            await self._save_tx(tx)
            return result

    async def complete_retrieval(self, tx_id: str) -> dict:
        tx = self._get_tx(tx_id)
        if tx["status"] != "awaiting_removal":
            raise DomainError(409, "invalid_state", tx["status"])
        weight = await self._wait_stable_weight(
            lambda w: w <= 0.15, timeout=25, message="Take the item out and close the locker door"
        )
        async with self.lock:
            tx = self._get_tx(tx_id)
            tx["removed_at"] = time.time()
            tx["status"] = "awaiting_closure"
            tx["removed_weight_kg"] = weight
            await self._save_tx(tx)
        return {"weight_kg": weight}

    async def finish_retrieval(self, tx_id: str) -> dict:
        async with self.lock:
            tx = self._get_tx(tx_id)
            if tx["status"] != "awaiting_closure":
                raise DomainError(409, "invalid_state", tx["status"])
            result = await self._command("lock", tx_id)
            payment = tx.get("payment") or {}
            if payment.get("status") == "paid" and payment.get("billable_minutes"):
                elapsed = payment["billable_minutes"] * 60
            elif payment.get("status") == "paid" and payment.get("created_at"):
                elapsed = payment["created_at"] - tx["deposit_at"]
            else:
                elapsed = time.time() - tx["deposit_at"]
            receipt = summarize(Pricing(**tx["pricing"]), tx["item"]["weight_kg"], elapsed)
            if payment.get("status") == "paid" and payment.get("amount_satang") is not None:
                receipt["amount_satang"] = payment["amount_satang"]
                receipt["amount_thb"] = round(payment["amount_satang"] / 100, 2)
            tx["status"] = "completed"
            tx["completed_at"] = time.time()
            tx["receipt"] = receipt
            tx.setdefault("events", []).append({"at": time.time(), "type": "completed", "detail": "retrieved"})
            await self._save_tx(tx)
            self.active_tx = None
            await self._save_locker(status="available", active_tx=None)
            await self.telemetry.write("tx_event", {"step": 9}, {"locker_id": LOCKER, "event": "completed"})
            return {"result": result, "receipt": receipt}

    # ----------------------------------------------------------------- weight
    async def _wait_stable_weight(
        self, predicate: Callable[[float], bool], timeout: float, message: str
    ) -> float:
        window = max(3, self.settings.weight_stable_window)
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            reading = self.registry.get("weight", 3.0)
            series = self.registry.weight_series(window)
            if reading and not reading["stale"] and len(series) >= window:
                if max(series) - min(series) <= self.settings.weight_stable_tolerance_kg:
                    average = round(statistics.fmean(series), 3)
                    if predicate(average):
                        await self._emit("weight.stable", "kiosk", {"weight_kg": average})
                        return average
            await asyncio.sleep(0.25)
        raise WeightNotStable(message)

    # ----------------------------------------------------------------- access
    async def claim(self, token: str) -> dict:
        hashed = hash_token(token, self.settings.pin_pepper)
        candidates = await asyncio.to_thread(self.store.get, "transactions")
        for tx in (candidates or {}).values():
            owner = tx.get("owner") or {}
            if owner.get("claim_hash") == hashed and tx["status"] in {"active", "awaiting_closure"}:
                if owner.get("claimed_at") is None:
                    owner["claimed_at"] = time.time()
                    tx["owner"] = owner
                    await self._save_tx(tx)
                session = sign({"tx": tx["id"], "scope": "owner"}, self.settings.admin_session_secret,
                               self.settings.claim_token_ttl_minutes * 60)
                return {"token": session, "tx": self.tx_owner(tx)}
        raise DomainError(401, "claim_invalid", "Claim link is invalid or already used")

    def _claim_scope(self, session: str) -> tuple[str, str]:
        payload = unsign(session, self.settings.admin_session_secret)
        if not payload or payload.get("scope") not in {"owner", "shared"}:
            raise DomainError(401, "invalid_session", "Owner session expired")
        return str(payload["tx"]), str(payload["scope"])

    def owner_tx_id(self, session: str) -> str:
        return self._claim_scope(session)[0]

    def owner_only(self, session: str) -> str:
        tx_id, scope = self._claim_scope(session)
        if scope != "owner":
            raise DomainError(403, "owner_only", "Shared access cannot manage this storage")
        return tx_id

    async def owner_storage(self, session: str) -> dict:
        tx_id = self.owner_tx_id(session)
        tx = await asyncio.to_thread(self.store.get, f"transactions/{tx_id}")
        if not tx:
            raise DomainError(404, "tx_not_found", tx_id)
        return self.tx_owner(tx)

    async def share(self, session: str, nickname: str, ttl_minutes: int) -> dict:
        tx_id = self.owner_only(session)
        token = new_token(18)
        grant = {
            "id": f"SH-{secrets.token_hex(4).upper()}",
            "tx_id": tx_id,
            "nickname": nickname,
            "token_hash": hash_token(token, self.settings.pin_pepper),
            "created_at": time.time(),
            "expires_at": time.time() + ttl_minutes * 60,
            "revoked_at": None,
        }
        await asyncio.to_thread(self.store.put, f"grants/{grant['id']}", grant)
        return {"grant": {k: v for k, v in grant.items() if k != "token_hash"},
                "url": f"{self.settings.public_base_url}/shared?t={token}"}

    async def revoke_share(self, session: str, grant_id: str) -> dict:
        tx_id = self.owner_only(session)
        grant = await asyncio.to_thread(self.store.get, f"grants/{grant_id}")
        if not grant or grant["tx_id"] != tx_id:
            raise DomainError(404, "grant_not_found", grant_id)
        grant["revoked_at"] = time.time()
        await asyncio.to_thread(self.store.put, f"grants/{grant_id}", grant)
        return grant

    async def accept_share(self, token: str) -> dict:
        hashed = hash_token(token, self.settings.pin_pepper)
        grants = await asyncio.to_thread(self.store.get, "grants")
        for grant in (grants or {}).values():
            if grant.get("token_hash") == hashed:
                if grant.get("revoked_at") or grant["expires_at"] < time.time():
                    raise DomainError(410, "grant_expired", "Invitation is no longer valid")
                tx = await asyncio.to_thread(self.store.get, f"transactions/{grant['tx_id']}")
                if not tx:
                    raise DomainError(404, "tx_not_found", grant["tx_id"])
                session = sign({"tx": tx["id"], "scope": "shared"}, self.settings.admin_session_secret, 3600)
                return {"token": session, "tx": {**self.tx_owner(tx), "shared_by": grant["nickname"]}}
        raise DomainError(401, "grant_invalid", "Invitation is invalid")

    async def history(self, session: str) -> list[dict]:
        tx_id = self.owner_tx_id(session)
        tx = await asyncio.to_thread(self.store.get, f"transactions/{tx_id}")
        return [self.tx_owner(tx)] if tx else []

    # ----------------------------------------------------------------- admin
    async def admin_overview(self) -> dict:
        transactions = await asyncio.to_thread(self.store.get, "transactions") or {}
        incidents = await asyncio.to_thread(self.store.get, "incidents") or {}
        values = list(transactions.values())
        today = time.time() - 86400
        return {
            "locker": self.locker,
            "sensors": self.sensors_snapshot(),
            "services": {
                "mqtt": self.mqtt.connected,
                "ai": await self._ai_healthy(),
                "telemetry": await self.telemetry.healthy(),
                "firebase": True,
            },
            "transactions": {
                "total": len(values),
                "active": sum(1 for t in values if t.get("status") == "active"),
                "completed": sum(1 for t in values if t.get("status") == "completed"),
                "today": sum(1 for t in values if t.get("created_at", 0) >= today),
            },
            "revenue_satang": sum(
                (t.get("receipt") or {}).get("amount_satang", 0) for t in values if t.get("status") == "completed"
            ),
            "incidents_open": sum(1 for i in incidents.values() if not i.get("resolved_at")),
            "presence": self.registry.get("presence", self.settings.mqtt_stale_seconds),
        }

    async def _ai_healthy(self) -> bool:
        if isinstance(self.ai, AiSimulator):
            return True
        return await self.ai.healthy()

    async def list_transactions(self, limit: int = 100) -> list[dict]:
        transactions = await asyncio.to_thread(self.store.get, "transactions") or {}
        ordered = sorted(transactions.values(), key=lambda t: t.get("created_at", 0), reverse=True)
        return [self.tx_admin(t) for t in ordered[:limit]]

    async def list_inspections(self, limit: int = 50) -> list[dict]:
        inspections = await asyncio.to_thread(self.store.get, "inspections") or {}
        ordered = sorted(inspections.values(), key=lambda i: i.get("at", 0), reverse=True)
        return ordered[:limit]

    async def list_incidents(self, limit: int = 50) -> list[dict]:
        incidents = await asyncio.to_thread(self.store.get, "incidents") or {}
        ordered = sorted(incidents.values(), key=lambda i: i.get("at", 0), reverse=True)
        return ordered[:limit]

    async def resolve_incident(self, incident_id: str) -> dict:
        incident = await asyncio.to_thread(self.store.get, f"incidents/{incident_id}")
        if not incident:
            raise DomainError(404, "incident_not_found", incident_id)
        incident["resolved_at"] = time.time()
        await asyncio.to_thread(self.store.put, f"incidents/{incident_id}", incident)
        return incident

    async def set_locker_status(self, status: str) -> dict:
        async with self.lock:
            if status == "available" and self.active_tx and self.active_tx.get("status") not in {"completed", "cancelled"}:
                raise DomainError(409, "locker_busy", "An active storage blocks maintenance exit")
            await self._save_locker(status=status, active_tx=self.locker.get("active_tx") if status != "available" else None)
            if status == "available":
                self.active_tx = None
            return self.locker

    async def resolve_recovery(self) -> dict:
        async with self.lock:
            if self.locker.get("status") != "recovery_required":
                raise DomainError(409, "not_in_recovery", self.locker.get("status"))
            await self._save_locker(status="available", active_tx=None)
            if self.active_tx and self.active_tx.get("status") == "recovery_required":
                self.active_tx["status"] = "cancelled"
                self.active_tx.setdefault("events", []).append(
                    {"at": time.time(), "type": "recovery_resolved", "detail": "operator confirmed"}
                )
                await self._save_tx(self.active_tx)
            self.active_tx = None
            return self.locker

    async def manual_command(self, action: str) -> dict:
        try:
            return await self.mqtt.send(action)
        except CommandTimeout as exc:
            await self._incident("manual_command_unconfirmed", "medium", f"{action} timed out")
            raise DomainError(504, "command_timeout", "Actuator status was not confirmed") from exc
        except CommandRejected as exc:
            raise DomainError(409, "command_rejected", str(exc)) from exc

    async def dev_reset(self) -> dict:
        """Mock-mode only: abandon the current session so a demo can restart."""
        async with self.lock:
            if self.active_tx and self.active_tx.get("status") not in {"completed", "cancelled"}:
                self.active_tx["status"] = "cancelled"
                self.active_tx.setdefault("events", []).append(
                    {"at": time.time(), "type": "dev_reset", "detail": "simulated reset"}
                )
                await self._save_tx(self.active_tx)
            self.active_tx = None
            await self._save_locker(status="available", active_tx=None)
            return {"locker": self.locker_public()}

    async def admin_demo_reset(self) -> dict:
        """Admin demo reset: end whatever the locker holds and make it available.

        Unlike admin_cancel_session this also ends an *active* storage (item
        stored, retrievable), so a demo can start over.  It never moves the
        lock: the operator empties the locker first.  The transaction is kept
        (status cancelled, with an audit event), not deleted.
        """
        async with self.lock:
            tx = self.active_tx
            cancelled = None
            if tx and tx.get("status") not in {"completed", "cancelled"}:
                previous = tx.get("status")
                tx["status"] = "cancelled"
                tx.setdefault("events", []).append({
                    "at": time.time(), "type": "admin_demo_reset",
                    "detail": f"admin reset the locker for a demo (was {previous})",
                })
                await self._save_tx(tx)
                cancelled = tx["id"]
            self.active_tx = None
            await self._save_locker(status="available", active_tx=None)
            log.info("admin demo reset: locker available, cancelled=%s", cancelled)
            return {"locker": self.locker_public(), "cancelled": cancelled}

    async def admin_cancel_session(self) -> dict:
        """Operator escape hatch for a stuck pre-storage session (no stored item)."""
        async with self.lock:
            tx = self.active_tx
            if not tx:
                await self._save_locker(status="available", active_tx=None)
                return {"locker": self.locker_public(), "cancelled": None}
            stuck = {
                "reserved", "inspecting", "inspection_failed", "ready_to_unlock",
                "awaiting_placement", "awaiting_confirm", "awaiting_closure",
                "retrieval_quoted", "payment_pending", "paid",
            }
            if tx.get("status") not in stuck:
                raise DomainError(409, "not_cancellable", f"Transaction is {tx.get('status')}")
            tx["status"] = "cancelled"
            tx.setdefault("events", []).append(
                {"at": time.time(), "type": "admin_cancelled", "detail": "operator cleared a stuck session"}
            )
            await self._save_tx(tx)
            self.active_tx = None
            await self._save_locker(status="available", active_tx=None)
            return {"locker": self.locker_public(), "cancelled": tx["id"]}

    async def settings_view(self) -> dict:
        stored = await asyncio.to_thread(self.store.get, "settings") or {}
        return {
            "pricing": self.pricing.snapshot(),
            "limits": {
                "max_weight_kg": self.settings.max_weight_kg,
                "pin_max_attempts": self.settings.pin_max_attempts,
                "payment_ttl_seconds": self.settings.payment_session_ttl_seconds,
            },
            "hardware": {
                "camera_source": self.settings.camera_source,
                "presence_source": self.settings.presence_source,
                "light_source": self.settings.light_source,
                "usb_lighting_mode": self.settings.usb_lighting_mode,
                "mqtt_host": self.settings.mqtt_host,
                "locker_id": LOCKER,
            },
            "overrides": stored,
        }

    async def save_settings(self, overrides: dict) -> dict:
        allowed = {
            "base_fee_satang", "rate_satang_per_kg_hour", "payment_ttl_seconds", "commercial_enabled",
        }
        clean = {k: v for k, v in overrides.items() if k in allowed}
        await asyncio.to_thread(self.store.put, "settings", {**(await asyncio.to_thread(self.store.get, "settings") or {}), **clean})
        return await self.settings_view()

    # ------------------------------------------------------------------ kiosk
    async def kiosk_state(self) -> dict:
        active = self.active_tx
        return {
            "locker": self.locker_public(),
            "tx": self.tx_public(active) if active else None,
            "item": (active.get("item") if active else None),
            "sensors": self.sensors_snapshot(),
            "presence": self.registry.get("presence", self.settings.mqtt_stale_seconds),
            "pricing": self.pricing.snapshot(),
            "server_time": time.time(),
        }

    async def capture_still(self, flash_ack: bool = False) -> Capture:
        """Adaptive lighting sequence: fresh light -> USB on -> settle -> capture -> restore."""
        light = self.registry.get("light", self.settings.mqtt_stale_seconds)
        low = bool(light and light["value"].get("low_light")) if light and isinstance(light.get("value"), dict) else False
        used_usb = False
        if low and self.usb_lights.status().get("available"):
            used_usb = self.usb_lights.set(True)
        try:
            if flash_ack:
                await asyncio.sleep(self.settings.screen_flash_settle_ms / 1000)
            return await asyncio.to_thread(self.camera.grab)
        finally:
            if used_usb:
                self.usb_lights.restore()


