import pytest

from app.decision import decide
from app.gemini_service import VisionResult
from app.preprocessing import ImageQuality
from app.schemas import Decision, Detection


@pytest.mark.parametrize(
    ("items", "vision_decision", "risk", "labels", "expected"),
    [
        (["book"], "ALLOW", "low", [], Decision.ALLOW),
        (["banana"], "ALLOW", "low", ["banana"], Decision.ALLOW),
        (["umbrella"], "ALLOW", "low", [], Decision.ALLOW),
        (["book", "shirt"], "ALLOW", "low", ["book"], Decision.ALLOW),
        ([], "ALLOW", "low", [], Decision.UNCERTAIN),
        (["closed bag"], "ALLOW", "low", [], Decision.ALLOW),
        (["backpack"], "ALLOW", "low", ["backpack"], Decision.ALLOW),
        (["book"], "ALLOW", "low", ["person"], Decision.ALLOW),
        (["chair"], "ALLOW", "low", ["chair"], Decision.UNCERTAIN),
        (["window", "curtain"], "ALLOW", "low", [], Decision.UNCERTAIN),
        (["knife"], "ALLOW", "low", ["knife"], Decision.REJECT),
        (["book"], "ALLOW", "low", ["backpack"], Decision.UNCERTAIN),
        (["book"], "ALLOW", "low", ["knife"], Decision.REJECT),
        (["book"], "ALLOW", "high", [], Decision.UNCERTAIN),
        (["scissors"], "REJECT", "high", [], Decision.REJECT),
        (["book"], "REJECT", "high", [], Decision.UNCERTAIN),
        (["knife"], "UNCERTAIN", "unknown", [], Decision.UNCERTAIN),
    ],
)
def test_policy(items, vision_decision, risk, labels, expected):
    vision = VisionResult(detected_items=items, decision=vision_decision, risk_level=risk, reason="test")
    detections = [Detection(class_name=label, confidence=0.9, bbox=(0, 0, 4, 4)) for label in labels]
    assert decide(ImageQuality(100, 100), detections, vision).decision is expected


def test_quality_and_missing_vision_fail_closed():
    vision = VisionResult(detected_items=["book"], decision="ALLOW", risk_level="low", reason="test")
    assert decide(ImageQuality(0, 0, "Dark"), [], vision).reason == "Dark"
    assert decide(ImageQuality(100, 100), [], None).decision is Decision.UNCERTAIN


def test_high_confidence_prohibited_yolo_detection_rejects_without_vision():
    detections = [Detection(class_name="scissors", confidence=0.81, bbox=(0, 0, 4, 4))]
    outcome = decide(ImageQuality(100, 100), detections, None)
    assert outcome.decision is Decision.REJECT
    assert outcome.risk_level == "high"
    assert outcome.alert is True
    assert "scissors" in outcome.reason


def test_low_confidence_prohibited_yolo_detection_still_requires_vision():
    detections = [Detection(class_name="scissors", confidence=0.69, bbox=(0, 0, 4, 4))]
    outcome = decide(ImageQuality(100, 100), detections, None)
    assert outcome.decision is Decision.UNCERTAIN


def test_container_is_allowed_with_medium_risk():
    vision = VisionResult(detected_items=["backpack"], decision="ALLOW", risk_level="low", reason="test")
    outcome = decide(ImageQuality(100, 100), [], vision)
    assert outcome.decision is Decision.ALLOW
    assert outcome.risk_level == "medium"


def test_scene_only_photo_is_not_an_allow():
    vision = VisionResult(detected_items=["chair", "window"], decision="ALLOW", risk_level="low", reason="test")
    outcome = decide(ImageQuality(100, 100), [], vision)
    assert outcome.decision is Decision.UNCERTAIN
    assert "camera" in outcome.reason


@pytest.mark.parametrize(
    ("label", "category"),
    [
        ("utility knife", "knife"), ("Kitchen Knife", "knife"), ("box cutter", "knife"),
        ("pair of scissors", "scissors"), ("pistol", "firearm"), ("toy gun", "firearm"),
        ("cigarette lighter", "lighter"), ("hand grenade", "explosive"),
        ("book", None), ("water bottle", None), ("guitar", None), ("glasses case", None),
    ],
)
def test_prohibited_category_matches_specific_labels(label, category):
    from app.decision import prohibited_category

    assert prohibited_category(label) == category


def test_vision_reject_with_specific_prohibited_label_rejects():
    vision = VisionResult(
        detected_items=["utility knife"], decision="REJECT", risk_level="high", reason="test"
    )
    outcome = decide(ImageQuality(100, 100), [], vision)
    assert outcome.decision is Decision.REJECT
    assert outcome.alert is True
    assert "knife" in outcome.reason


def test_vision_allow_with_specific_prohibited_label_is_not_allowed():
    vision = VisionResult(
        detected_items=["pocket knife"], decision="ALLOW", risk_level="low", reason="test"
    )
    assert decide(ImageQuality(100, 100), [], vision).decision is Decision.UNCERTAIN
