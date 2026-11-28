"""Prove the real AI client talks to the AI service and stays fail-closed."""

import asyncio

from app.ai import AiClient, AiUnavailable
from app.config import get_settings
from app.hardware.camera import MockCamera


async def main() -> None:
    settings = get_settings()
    print("ai url:", settings.ai_service_url)
    jpeg = MockCamera().grab().jpeg
    client = AiClient(settings)
    try:
        result = await client.inspect(jpeg)
        print("decision:", result["decision"], "| source:", result["source"], "| latency:", result.get("latency_ms"), "ms")
    except AiUnavailable as exc:
        print("fail-closed:", exc)

    client.key = "wrong"
    try:
        await client.inspect(jpeg)
        print("ERROR: wrong key accepted")
    except AiUnavailable as exc:
        print("wrong key rejected:", str(exc)[:90])


if __name__ == "__main__":
    asyncio.run(main())
