"""USB lamp control: uhubctl command shape and the dark/bright hysteresis."""

from __future__ import annotations

import subprocess
from types import SimpleNamespace

from app.hardware.lighting import AutoLightController, UsbLights


def lights(**overrides) -> UsbLights:
    settings = SimpleNamespace(
        usb_lighting_mode="usb_power", usb_hub_location="1,2,3,4", usb_hub_port="",
        uhubctl_path="/usr/sbin/uhubctl", uhubctl_sudo=True,
    )
    for key, value in overrides.items():
        setattr(settings, key, value)
    return UsbLights(settings)


def test_set_switches_every_listed_hub_through_sudo(monkeypatch):
    calls = []

    def fake_run(cmd, **_):
        calls.append(cmd)
        if cmd[0] == "lsblk":
            return subprocess.CompletedProcess(cmd, 0, "mmcblk0 mmc\n", "")
        return subprocess.CompletedProcess(cmd, 0, "Current status for hub 1\n", "")

    monkeypatch.setattr(subprocess, "run", fake_run)
    usb = lights()
    assert usb.set(False) is True
    actions = [c for c in calls if "-a" in c]
    assert actions == [["sudo", "-n", "/usr/sbin/uhubctl", "-l", h, "-a", "off"] for h in "1234"]
    assert usb.enabled is False


def test_refuses_when_usb_storage_is_attached(monkeypatch):
    def fake_run(cmd, **_):
        if cmd[0] == "lsblk":
            return subprocess.CompletedProcess(cmd, 0, "sda usb\nmmcblk0 mmc\n", "")
        return subprocess.CompletedProcess(cmd, 0, "Current status for hub 1\n", "")

    monkeypatch.setattr(subprocess, "run", fake_run)
    usb = lights()
    assert usb.set(True) is False
    assert "storage" in usb.last_error


class FakeLights:
    def __init__(self, ok=True):
        self.ok, self.calls, self.baseline, self.last_error = ok, [], False, None

    def set(self, on):
        self.calls.append(on)
        return self.ok


def test_dark_turns_on_only_after_the_hold_time():
    ctl = AutoLightController(FakeLights(), on_below=35, off_above=45, hold_seconds=3)
    assert ctl.decide(10, 0.0) is None
    assert ctl.decide(10, 2.0) is None
    assert ctl.decide(10, 3.0) is True
    assert ctl.apply(True, 3.0) is True
    assert ctl.decide(10, 10.0) is None  # already on


def test_dead_band_keeps_the_current_state_and_bright_turns_off():
    fake = FakeLights()
    ctl = AutoLightController(fake, on_below=35, off_above=45, hold_seconds=0)
    ctl.apply(True, 0.0)
    assert ctl.decide(40, 1.0) is None     # between thresholds: no flicker
    assert ctl.decide(80, 2.0) is False
    ctl.apply(False, 2.0)
    assert fake.baseline is False


def test_a_brief_flash_does_not_switch():
    ctl = AutoLightController(FakeLights(), on_below=35, off_above=45, hold_seconds=3)
    ctl.want = False
    assert ctl.decide(10, 0.0) is None
    assert ctl.decide(90, 1.0) is None   # back to bright: candidate dropped
    assert ctl.decide(10, 2.0) is None   # dark again starts a fresh hold
    assert ctl.decide(10, 4.9) is None
    assert ctl.decide(10, 5.0) is True


def test_missing_reading_never_switches_and_failures_back_off():
    fake = FakeLights(ok=False)
    ctl = AutoLightController(fake, on_below=35, off_above=45, hold_seconds=0)
    assert ctl.decide(None, 0.0) is None
    assert ctl.decide(10, 1.0) is True
    assert ctl.apply(True, 1.0) is False
    assert ctl.decide(10, 5.0) is None    # backing off after a failure
    assert ctl.decide(10, 32.0) is True
