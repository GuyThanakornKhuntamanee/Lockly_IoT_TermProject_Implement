from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from app import gemini_service
from app.schemas import Decision, Detection


@pytest.fixture
def client(monkeypatch):
    factory = Mock()
    monkeypatch.setattr(gemini_service.genai, "Client", factory)
    service = gemini_service.GeminiService("test-key", "test-model", 2000)
    opts = factory.call_args.kwargs["http_options"]
    assert opts.timeout == 2000 and opts.retry_options.attempts == 1
    return service, factory.return_value.models.generate_content


def test_structured_request_and_response(client):
    service, generate = client
    generate.return_value.text = (
        '{"detected_items":["book"],"risk_level":"low","decision":"ALLOW","reason":"Visible book"}'
    )
    detection = Detection(class_name="book", confidence=0.95, bbox=(0, 0, 4, 4))
    assert service.analyze(b"jpeg", [detection]).decision is Decision.ALLOW
    request = generate.call_args.kwargs
    assert request["model"] == "test-model"
    assert '"class_name": "book"' in request["contents"][0]
    assert request["contents"][1].inline_data.data == b"jpeg"
    assert request["config"].response_mime_type == "application/json"


@pytest.mark.parametrize("body", [None, "invalid json", '{"decision":"OPEN"}'])
def test_rejects_missing_or_invalid_output(client, body):
    service, generate = client
    generate.return_value.text = body
    with pytest.raises((ValueError, ValidationError)):
        service.analyze(b"jpeg", [])


def test_propagates_timeout_to_pipeline(client):
    service, generate = client
    generate.side_effect = TimeoutError
    with pytest.raises(TimeoutError):
        service.analyze(b"jpeg", [])


def test_rate_limit_opens_a_short_circuit_breaker(client):
    service, generate = client
    generate.side_effect = RuntimeError("HTTP 429 RESOURCE_EXHAUSTED")

    with pytest.raises(gemini_service.GeminiRateLimited):
        service.analyze(b"jpeg", [])
    assert generate.call_count == 1

    with pytest.raises(gemini_service.GeminiRateLimited):
        service.analyze(b"jpeg", [])
    assert generate.call_count == 1


def test_sdk_serializes_schema_without_live_request(monkeypatch):
    import json

    service = gemini_service.GeminiService("test-key", "test-model")
    body = '{"detected_items":["book"],"risk_level":"low","decision":"ALLOW","reason":"Visible book"}'
    sdk_response = gemini_service.types.HttpResponse(
        headers={},
        body=json.dumps({"candidates": [{"content": {"parts": [{"text": body}]}}]}),
    )
    transport = Mock(return_value=sdk_response)
    monkeypatch.setattr(service.client.models._api_client, "request", transport)

    assert service.analyze(b"jpeg", []).decision is Decision.ALLOW
    _, _, payload, _ = transport.call_args.args
    config = payload["generationConfig"]
    assert config["responseMimeType"] == "application/json"
    assert "additional_properties" not in config["responseSchema"]
    assert "additionalProperties" not in config["responseSchema"]
    assert set(config["responseSchema"]["required"]) == {
        "detected_items", "risk_level", "decision", "reason",
    }


BOOK = '{"detected_items":["book"],"risk_level":"low","decision":"ALLOW","reason":"Visible book"}'


@pytest.fixture
def fallback_client(monkeypatch):
    factory = Mock()
    monkeypatch.setattr(gemini_service.genai, "Client", factory)
    service = gemini_service.GeminiService(
        "test-key", "primary", 2000, 2, fallback_models=("fallback",)
    )
    return service, factory.return_value.models.generate_content


def test_rate_limited_primary_falls_back_to_next_model(fallback_client):
    service, generate = fallback_client
    ok = Mock(text=BOOK)
    generate.side_effect = [RuntimeError("429 RESOURCE_EXHAUSTED"), ok]

    assert service.analyze(b"jpeg", []).decision is Decision.ALLOW
    assert [c.kwargs["model"] for c in generate.call_args_list] == ["primary", "fallback"]

    # The primary stays in cooldown, so the next request goes straight to the fallback.
    generate.side_effect = [ok]
    assert service.analyze(b"jpeg", []).decision is Decision.ALLOW
    assert generate.call_args_list[-1].kwargs["model"] == "fallback"


def test_unavailable_primary_falls_back_to_next_model(fallback_client):
    service, generate = fallback_client
    generate.side_effect = [RuntimeError("503 UNAVAILABLE"), Mock(text=BOOK)]
    assert service.analyze(b"jpeg", []).decision is Decision.ALLOW
    assert [c.kwargs["model"] for c in generate.call_args_list] == ["primary", "fallback"]


def test_all_models_rate_limited_raises_rate_limited(fallback_client):
    service, generate = fallback_client
    generate.side_effect = RuntimeError("429 RESOURCE_EXHAUSTED")
    with pytest.raises(gemini_service.GeminiRateLimited):
        service.analyze(b"jpeg", [])
    assert generate.call_count == 2
    with pytest.raises(gemini_service.GeminiRateLimited):
        service.analyze(b"jpeg", [])
    assert generate.call_count == 2


def test_invalid_output_does_not_fall_back(fallback_client):
    service, generate = fallback_client
    generate.return_value.text = "invalid json"
    with pytest.raises((ValueError, ValidationError)):
        service.analyze(b"jpeg", [])
    assert {c.kwargs["model"] for c in generate.call_args_list} == {"primary"}
