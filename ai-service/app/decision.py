import re
from dataclasses import dataclass

from app.gemini_service import VisionResult
from app.preprocessing import ImageQuality
from app.schemas import Decision, Detection, RiskLevel

PROHIBITED_ITEMS = frozenset({"knife", "scissors", "firearm", "explosive", "lighter"})
# Gemini remains the decision engine for ordinary items.  This is a narrowly
# scoped, fail-safe override for high-confidence detections of explicitly
# prohibited objects, including when the Gemini API is temporarily unavailable.
YOLO_PROHIBITED_CONFIDENCE = 0.70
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
# Gemini is asked for the canonical labels above, but it often answers with a
# more specific name ("utility knife", "pair of scissors", "pistol").  Any word
# below inside a label maps that label to its prohibited category.
PROHIBITED_WORDS = {
    "knife": "knife", "knives": "knife", "dagger": "knife", "machete": "knife",
    "scissor": "scissors", "scissors": "scissors", "shears": "scissors",
    "gun": "firearm", "guns": "firearm", "firearm": "firearm", "pistol": "firearm",
    "handgun": "firearm", "revolver": "firearm", "rifle": "firearm", "shotgun": "firearm",
    "explosive": "explosive", "explosives": "explosive", "grenade": "explosive",
    "dynamite": "explosive", "firecracker": "explosive", "firecrackers": "explosive",
    "lighter": "lighter", "lighters": "lighter",
}
PROHIBITED_PHRASES = {"box cutter": "knife", "utility blade": "knife"}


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


def prohibited_category(label: str) -> str | None:
    """Return the prohibited category a free-form label belongs to, if any."""
    label = normalize(label)
    if label in PROHIBITED_ITEMS:
        return label
    for phrase, category in PROHIBITED_PHRASES.items():
        if phrase in label:
            return category
    for word in re.split(r"[^a-z]+", label):
        if word in PROHIBITED_WORDS:
            return PROHIBITED_WORDS[word]
    return None


def prohibited_in(labels) -> set[str]:
    return {category for label in labels if (category := prohibited_category(label))}


def decide(
    quality: ImageQuality,
    detections: list[Detection],
    vision: VisionResult | None,
) -> Outcome:
    if quality.reason:
        return uncertain(quality.reason)

    prohibited_yolo = {
        normalize(item.class_name)
        for item in detections
        if item.confidence >= YOLO_PROHIBITED_CONFIDENCE
    } & PROHIBITED_ITEMS
    if prohibited_yolo:
        labels = ", ".join(sorted(prohibited_yolo))
        return Outcome(
            Decision.REJECT,
            "high",
            f"Object detection identified prohibited item: {labels}",
            alert=True,
        )

    if vision is None:
        return uncertain("Vision analysis unavailable")

    visible = {normalize(label) for label in vision.detected_items}
    yolo = {normalize(item.class_name) for item in detections}
    visible_prohibited = prohibited_in(visible)
    if vision.decision is Decision.REJECT and visible_prohibited:
        labels = ", ".join(sorted(visible_prohibited))
        return Outcome(
            Decision.REJECT, "high", f"Vision identified a visible prohibited item: {labels}",
            alert=True,
        )
    if visible and visible <= SCENE_LABELS:
        return uncertain(
            "No item is visible inside the locker; the camera is framing the room, not the tray"
        )
    if prohibited_in(yolo) and not visible_prohibited:
        return uncertain("Object detection flagged a prohibited item that vision did not name")
    if vision.decision is not Decision.ALLOW or vision.risk_level != "low":
        return uncertain("Vision analysis did not establish a low-risk allow decision")
    if not visible or "" in visible:
        return uncertain("Vision analysis did not identify the visible items")
    if visible_prohibited:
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
