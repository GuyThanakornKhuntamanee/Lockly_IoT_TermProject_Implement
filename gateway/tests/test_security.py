import time

from app.security import hash_pin, hash_token, new_token, sign, unsign, verify_pin

PEPPER = "pepper"


def test_pin_hash_verifies_and_rejects():
    stored = hash_pin("123456", PEPPER)
    assert verify_pin("123456", stored, PEPPER)
    assert not verify_pin("123457", stored, PEPPER)


def test_pin_hash_is_salted():
    assert hash_pin("123456", PEPPER) != hash_pin("123456", PEPPER)


def test_token_hash_is_deterministic_but_token_is_not():
    token = new_token()
    assert hash_token(token, PEPPER) == hash_token(token, PEPPER)
    assert new_token() != new_token()


def test_signed_payload_roundtrip_and_tamper_detection():
    token = sign({"tx": "LK-1", "scope": "owner"}, "secret", 60)
    assert unsign(token, "secret")["tx"] == "LK-1"
    assert unsign(token, "other-secret") is None
    raw, mac = token.split(".")
    assert unsign(f"{raw}x.{mac}", "secret") is None


def test_expired_token_is_rejected(monkeypatch):
    token = sign({"tx": "LK-1"}, "secret", -1)
    assert unsign(token, "secret") is None


def test_short_lived_pickup_token_expires():
    token = sign({"tx": "LK-1", "scope": "pickup"}, "secret", 1)
    assert unsign(token, "secret") is not None
    time.sleep(1.1)
    assert unsign(token, "secret") is None
