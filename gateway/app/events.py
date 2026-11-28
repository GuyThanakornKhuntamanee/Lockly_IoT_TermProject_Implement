"""In-process event bus feeding Server-Sent Events.

Scopes are explicit so a kiosk subscriber never receives owner-private data.
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field


@dataclass
class Event:
    type: str
    scope: str
    data: dict = field(default_factory=dict)
    at: float = field(default_factory=time.time)

    def as_dict(self) -> dict:
        return {"type": self.type, "scope": self.scope, "data": self.data, "at": self.at}


class EventBus:
    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue] = set()
        self._scopes: dict[asyncio.Queue, set[str]] = {}
        self._history: list[Event] = []
        self._lock = asyncio.Lock()

    async def publish(self, event: Event) -> None:
        async with self._lock:
            self._history.append(event)
            del self._history[:-200]
            for queue in list(self._subscribers):
                if event.scope in self._scopes[queue] or "all" in self._scopes[queue]:
                    if queue.full():
                        continue
                    queue.put_nowait(event)

    def recent(self, scope: str, limit: int = 20) -> list[dict]:
        return [e.as_dict() for e in self._history if e.scope in (scope, "all")][-limit:]

    async def subscribe(self, scopes: set[str]) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=100)
        async with self._lock:
            self._subscribers.add(queue)
            self._scopes[queue] = scopes
        return queue

    async def unsubscribe(self, queue: asyncio.Queue) -> None:
        async with self._lock:
            self._subscribers.discard(queue)
            self._scopes.pop(queue, None)
