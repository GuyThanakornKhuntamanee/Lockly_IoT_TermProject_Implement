"""HC-SR04 pulse picking: crosstalk and far multipath never become a distance."""

from __future__ import annotations

from app.hardware.presence import pick_pulse_cm

MIN_US, MAX_US = 600.0, 23000.0


def pulse(edges: list[tuple[int, int]]) -> float | None:
    return pick_pulse_cm(edges, MIN_US, MAX_US)


def test_trigger_crosstalk_is_not_a_reading():
    # a 100 us blip at the trigger edge is ~1.7 cm, below the 10 cm floor
    assert pulse([(1, 0), (0, 100_000)]) is None


def test_nearest_surface_wins_over_far_multipath():
    # 7.6 ms (131 cm wall) then 3.1 ms (53 cm person) in the same window
    edges = [(1, 0), (0, 7_600_000), (1, 20_000_000), (0, 23_100_000)]
    assert pulse(edges) == 53.4


def test_no_echo_means_none_not_four_metres():
    assert pulse([]) is None
    assert pulse([(1, 0)]) is None


def test_pulses_outside_the_range_are_dropped():
    assert pulse([(1, 0), (0, 500_000)]) is None  # 8.6 cm
    assert pulse([(1, 0), (0, 30_000_000)]) is None  # 517 cm


# Bench capture 2026-12-01: TRIG leaking into ECHO gave a pulse that tracked the
# trigger width (500 us -> 308 us, 1000 us -> 790 us, 2000 us -> 1815 us), so
# the old code reported a steady ~13 cm "person" from a sensor measuring nothing.
TRIG_RISE, TRIG_FALL = 1_000_000_000, 1_001_000_000  # 1 ms trigger, ns timestamps


def test_pulse_that_starts_while_trigger_is_high_is_crosstalk():
    leaked = [(1, TRIG_RISE + 210_000), (0, TRIG_RISE + 1_000_000)]  # 790 us, inside the trigger
    assert pick_pulse_cm(leaked, MIN_US, MAX_US) == 13.6  # what the old code reported
    assert pick_pulse_cm(leaked, MIN_US, MAX_US, TRIG_FALL) is None


def test_real_echo_after_trigger_fall_still_measures():
    echo = [(1, TRIG_FALL + 450_000), (0, TRIG_FALL + 450_000 + 2_900_000)]  # 2.9 ms = 50 cm
    assert pick_pulse_cm(echo, MIN_US, MAX_US, TRIG_FALL) == 50.0


def test_crosstalk_does_not_hide_a_real_echo_in_the_same_window():
    edges = [
        (1, TRIG_RISE + 210_000), (0, TRIG_RISE + 1_000_000),          # leaked
        (1, TRIG_FALL + 450_000), (0, TRIG_FALL + 450_000 + 2_900_000),  # real 50 cm
    ]
    assert pick_pulse_cm(edges, MIN_US, MAX_US, TRIG_FALL) == 50.0


def test_crosstalk_rises_counts_only_edges_before_the_fall():
    from app.hardware.presence import crosstalk_rises

    edges = [(1, TRIG_RISE + 210_000), (0, TRIG_FALL), (1, TRIG_FALL + 450_000)]
    assert crosstalk_rises(edges, TRIG_FALL) == 1
    assert crosstalk_rises(edges, None) == 0
