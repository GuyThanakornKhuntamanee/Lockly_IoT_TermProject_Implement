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
