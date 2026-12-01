"""Presence confirms fast even when single ultrasonic pings are dropped."""

from __future__ import annotations

from app.hardware.presence import PresenceReading, PresenceTracker


def _r(t, cm):
    return PresenceReading(cm, None, cm is not None, "gpio", t)


def test_dropped_echo_does_not_restart_arrival_debounce():
    tr = PresenceTracker(threshold_cm=100, debounce_ms=150, idle_seconds=2)
    # ~13 Hz, person at 60 cm, every other ping lost
    seq = [(0.000, 60), (0.077, None), (0.154, 60)]
    out = [tr.update(_r(t, cm)) for t, cm in seq]
    assert out[-1] is True          # confirmed after ~150 ms despite the drop


def test_valid_far_reading_restarts_arrival():
    tr = PresenceTracker(threshold_cm=100, debounce_ms=150, idle_seconds=2)
    assert tr.update(_r(0.0, 60)) is False
    assert tr.update(_r(0.08, 250)) is False   # walked past
    assert tr.update(_r(0.16, 60)) is False    # run restarted
    assert tr.update(_r(0.32, 60)) is True


def test_absence_still_needs_idle_seconds():
    tr = PresenceTracker(threshold_cm=100, debounce_ms=150, idle_seconds=2)
    tr.update(_r(0.0, 60)); tr.update(_r(0.2, 60))
    assert tr.state.confirmed
    assert tr.update(_r(1.0, None)) is True
    assert tr.update(_r(2.1, 300)) is True
    assert tr.update(_r(3.1, 300)) is False
