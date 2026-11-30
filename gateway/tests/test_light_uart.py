"""UART bridge parsing: valid lines update the reading, garbage never does."""

from __future__ import annotations

from app.hardware.lighting import UartLight, raw_to_level


def make_sensor(invert: bool = False, raw_min: float = 0.0, raw_max: float = 4095.0) -> UartLight:
    class Settings:
        serial_port = "/dev/null"
        serial_baud = 115200
        light_invert = invert
        light_raw_min = raw_min
        light_raw_max = raw_max

    return UartLight(Settings())


def test_valid_line_sets_raw_and_level():
    sensor = make_sensor()
    sensor._ingest('{"sensor":"light","raw_value":2048,"status":"ok"}')
    reading = sensor.read()
    assert reading.raw == 2048
    assert reading.level == 50.0
    assert reading.low_light is False


def test_status_error_reports_unavailable_instead_of_zero():
    sensor = make_sensor()
    sensor._ingest('{"sensor":"light","raw_value":null,"status":"error"}')
    reading = sensor.read()
    assert reading.raw is None
    assert reading.level is None
    assert reading.low_light is None


def test_garbage_line_does_not_invent_a_value():
    sensor = make_sensor()
    sensor._ingest("noise from a floating rx line")
    reading = sensor.read()
    assert reading.raw is None
    assert reading.reason == "no_reading"


def test_out_of_range_raw_is_clamped_not_wrapped():
    assert raw_to_level(99999, 0, 4095, False) == 100.0
    assert raw_to_level(-5, 0, 4095, False) == 0.0
    assert raw_to_level(None, 0, 4095, False) is None


def test_invert_flips_the_direction():
    sensor = make_sensor(invert=True)
    sensor._ingest('{"sensor":"light","raw_value":0,"status":"ok"}')
    assert sensor.read().level == 100.0
    assert sensor.read().low_light is False


def test_calibrated_span_maps_bright_to_100_and_dark_to_0():
    # measured on the rig: bright ~946, dark ~2900, higher raw = darker
    sensor = make_sensor(invert=True, raw_min=946, raw_max=2900)
    sensor._ingest('{"sensor":"light","raw_value":946,"status":"ok"}')
    assert sensor.read().level == 100.0
    assert sensor.read().low_light is False
    sensor._ingest('{"sensor":"light","raw_value":2900,"status":"ok"}')
    assert sensor.read().level == 0.0
    assert sensor.read().low_light is True
