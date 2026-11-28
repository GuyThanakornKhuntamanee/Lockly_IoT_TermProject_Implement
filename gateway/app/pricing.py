"""Billing rules. Money is integer satang; timestamps come from the server."""

from dataclasses import dataclass
from math import ceil, floor

SATANG_PER_THB = 100


@dataclass(frozen=True)
class Pricing:
    base_fee_satang: int
    rate_satang_per_kg_hour: int
    max_weight_kg: float

    def snapshot(self) -> dict:
        return {
            "base_fee_satang": self.base_fee_satang,
            "rate_satang_per_kg_hour": self.rate_satang_per_kg_hour,
            "max_weight_kg": self.max_weight_kg,
        }


def billable_half_hours(elapsed_seconds: float) -> int:
    """Half-hour blocks, rounded up, minimum one block. 3h30m -> 7, 3h31m -> 8."""
    seconds = max(0.0, elapsed_seconds)
    return max(1, ceil(seconds / 1800.0))


def calculate_charge_satang(pricing: Pricing, weight_kg: float, elapsed_seconds: float) -> int:
    half_hours = billable_half_hours(elapsed_seconds)
    # base + rate * kg * (half_hours / 2), rounded half-up to the satang.
    weighted = pricing.rate_satang_per_kg_hour * weight_kg * half_hours
    return pricing.base_fee_satang + int(floor(weighted / 2 + 0.5))


def summarize(pricing: Pricing, weight_kg: float, elapsed_seconds: float) -> dict:
    half_hours = billable_half_hours(elapsed_seconds)
    amount = calculate_charge_satang(pricing, weight_kg, elapsed_seconds)
    return {
        "base_fee_satang": pricing.base_fee_satang,
        "rate_satang_per_kg_hour": pricing.rate_satang_per_kg_hour,
        "weight_kg": round(weight_kg, 3),
        "billable_minutes": half_hours * 30,
        "amount_satang": amount,
        "amount_thb": round(amount / SATANG_PER_THB, 2),
    }
