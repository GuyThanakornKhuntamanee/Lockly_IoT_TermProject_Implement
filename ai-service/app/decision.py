from dataclasses import dataclass

from app.gemini_service import VisionResult
from app.preprocessing import ImageQuality
from app.schemas import Decision, Detection, RiskLevel

PROHIBITED_ITEMS = frozenset({"knife", "scissors", "firearm", "explosive", "lighter"})
# A bag is the main thing people store, so it is accepted (medium risk) rather
# than refused. Only a container that the vision model did *not* name but YOLO
# did is treated as a possible concealment.
OPAQUE_CONTAINERS = frozenset({
    "bag", "backpack", "box", "closed bag", "closed box", "closed container",
    "container", "handbag", "opaque container", "sealed bag", "sealed box", "suitcase",
})
# Room furniture that means the camera is not looking at locker contents.
SCENE_LABELS = frozenset({
    "blinds", "building", "ceiling", "chair", "curtain", "desk", "door", "floor",
    "outdoor", "room", "sky", "table", "tree", "wall", "window",
})
LABELS = {"books": "book", "scissor": "scissors", "gun": "firearm", "t shirt": "t-shirt"}


@dataclass(frozen=True)
class Outcome:
    decision: Decision
    risk_level: RiskLevel
    reason: str
    alert: bool = False


def uncertain(reason: str) -> Outcome:
    return Outcome(Decision.UNCERTAIN, "unknown", reason)


def normalize(label: str) -> str:
    label = " ".join(label.casefold().split())
    return LABELS.get(label, label)


def decide(
    quality: ImageQuality,
    detections: list[Detection],
    vision: VisionResult | None,
) -> Outcome:
    if quality.reason:
        return uncertain(quality.reason)
    if vision is None:
        return uncertain("Vision analysis unavailable")

    visible = {normalize(label) for label in vision.detected_items}
    yolo = {normalize(item.class_name) for item in detections}
    if vision.decision is Decision.REJECT and visible & PROHIBITED_ITEMS:
        return Outcome(Decision.REJECT, "high", "Vision identified a visible prohibited item", alert=True)
    if visible and visible <= SCENE_LABELS:
        return uncertain(
            "No item is visible inside the locker; the camera is framing the room, not the tray"
        )
    if yolo & PROHIBITED_ITEMS and not visible & PROHIBITED_ITEMS:
        return uncertain("Object detection flagged a prohibited item that vision did not name")
    if vision.decision is not Decision.ALLOW or vision.risk_level != "low":
        return uncertain("Vision analysis did not establish a low-risk allow decision")
    if not visible or "" in visible:
        return uncertain("Vision analysis did not identify the visible items")
    if visible & PROHIBITED_ITEMS:
        return uncertain("Vision allow decision conflicts with a prohibited item label")
    if (yolo & OPAQUE_CONTAINERS) - visible:
        return uncertain("Object detection saw a container the vision result did not name")
    if visible & OPAQUE_CONTAINERS:
        return Outcome(
            Decision.ALLOW,
            "medium",
            "Container accepted: contents are not verifiable from the photo",
        )
    return Outcome(Decision.ALLOW, "low", "Gemini assessed the visible items as low risk")
