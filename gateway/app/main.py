"""Lockly gateway application: API, static frontend host and service wiring."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .ai import build_ai
from .api import admin, kiosk, owner, system
from .config import GATEWAY_DIR, Settings, get_settings
from .events import EventBus
from .hardware.camera import build_camera
from .hardware.lighting import AutoLightController, UsbLights, build_light
from .hardware.presence import PresenceTracker, build_presence
from .monitor import SensorLoop
from .mqtt import MqttLink
from .services.locker import DomainError, LockerService
from .state import Registry
from .store import StoreError, build_store
from .telemetry import InfluxTelemetry

log = logging.getLogger(__name__)

FRONTEND_DIR = GATEWAY_DIR / "frontend"
CAPTURES_DIR = GATEWAY_DIR.parent / "data" / "captures"
DEFAULT_SECRETS = {"change-me", ""}


class _NoCacheStaticFiles(StaticFiles):
    """Revalidate static assets so a deployed UI fix reaches an open kiosk."""

    def file_response(self, *args, **kwargs):  # noqa: ANN002, ANN003 - Starlette internal signature
        response = super().file_response(*args, **kwargs)
        response.headers["cache-control"] = "no-cache"
        return response


def create_app(
    settings: Settings | None = None,
    *,
    store=None,
    telemetry=None,
    mqtt=None,
    camera=None,
    ai=None,
    presence=None,
    light=None,
    start_background: bool = True,
) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if settings.app_mode == "real":
            weak = [
                name
                for name, value in (
                    ("ADMIN_PASSWORD", settings.admin_password),
                    ("ADMIN_SESSION_SECRET", settings.admin_session_secret),
                    ("KIOSK_TOKEN", settings.kiosk_token),
                    ("PIN_PEPPER", settings.pin_pepper),
                )
                if value in DEFAULT_SECRETS
            ]
            if weak:
                raise RuntimeError(f"real mode refuses to start with default secrets: {', '.join(weak)}")

        registry = Registry()
        bus = EventBus()
        telemetry_ = telemetry or InfluxTelemetry(settings)
        store_ = store or build_store(settings)
        camera_ = camera or build_camera(settings)
        ai_ = ai or build_ai(settings)
        presence_ = presence or build_presence(settings)
        light_ = light or build_light(settings)
        mqtt_ = mqtt or MqttLink(settings, registry, telemetry_, bus)
        usb_lights = UsbLights(settings)
        tracker = PresenceTracker(
            settings.presence_distance_cm,
            settings.presence_debounce_ms,
            settings.presence_idle_seconds,
        )
        svc = LockerService(
            settings=settings,
            store=store_,
            telemetry=telemetry_,
            registry=registry,
            bus=bus,
            mqtt=mqtt_,
            camera=camera_,
            ai=ai_,
            usb_lights=usb_lights,
            captures_dir=CAPTURES_DIR,
        )
        await svc.load()

        sensor_loop = None
        if start_background:
            await telemetry_.start()
            if hasattr(mqtt_, "start"):
                mqtt_.start(asyncio.get_running_loop())
            sensor_loop = SensorLoop(
                registry,
                telemetry_,
                bus,
                presence_,
                tracker,
                light_,
                settings.mqtt_stale_seconds,
                auto_light=(
                    AutoLightController(
                        usb_lights,
                        settings.usb_light_on_below,
                        settings.usb_light_off_above,
                        settings.usb_light_hold_seconds,
                    )
                    if settings.usb_light_auto and settings.usb_lighting_mode == "usb_power"
                    else None
                ),
            )
            sensor_loop.start()

        async def reservation_sweeper() -> None:
            while True:
                await asyncio.sleep(15)
                try:
                    await svc.release_stale_reservation()
                except Exception as exc:  # noqa: BLE001 - keep sweeping
                    logging.getLogger(__name__).warning("reservation sweep: %s", exc)

        sweeper = asyncio.create_task(reservation_sweeper()) if start_background else None

        app.state.settings = settings
        app.state.service = svc
        app.state.bus = bus
        app.state.presence = presence_
        app.state.light = light_
        app.state.sensor_loop = sensor_loop

        yield

        if sweeper:
            sweeper.cancel()
        if sensor_loop:
            await sensor_loop.stop()
        if hasattr(mqtt_, "stop"):
            mqtt_.stop()
        await telemetry_.stop()
        if hasattr(camera_, "close"):
            camera_.close()

    app = FastAPI(title="Lockly Gateway", version="1.0.0", lifespan=lifespan)

    @app.exception_handler(DomainError)
    async def domain_error(_request: Request, exc: DomainError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.error, "detail": exc.detail},
        )

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        field = ".".join(str(part) for part in first.get("loc", ())[1:]) or "body"
        return JSONResponse(
            status_code=422,
            content={"error": "invalid_request", "detail": f"{field}: {first.get('msg', 'invalid')}"},
        )

    @app.exception_handler(StoreError)
    async def store_error(_request: Request, exc: StoreError):
        log.error("store failure: %s", exc)
        return JSONResponse(
            status_code=503,
            content={"error": "database_unavailable", "detail": str(exc)[:200]},
        )

    app.include_router(system.router)
    app.include_router(kiosk.router)
    app.include_router(owner.router)
    app.include_router(admin.router)

    def page(filename: str):
        async def handler() -> HTMLResponse:
            html = (FRONTEND_DIR / filename).read_text(encoding="utf-8")
            # The marker tells js/live.js that a Gateway is serving this page.
            marker = "<script>window.LOCKLY_LIVE_BOOT=true;</script>"
            return HTMLResponse(html.replace("</head>", marker + "</head>", 1))

        return handler

    @app.get("/", include_in_schema=False)
    async def root() -> RedirectResponse:
        # The public entry point is the user surface. The kiosk is a device URL.
        return RedirectResponse("/mobile", status_code=307)

    for path, filename in (
        ("/pay", "pay.html"),
        ("/claim", "mobile.html"),
        ("/shared", "mobile.html"),
        ("/index.html", "index.html"),
        ("/kiosk", "index.html"),
        ("/mobile", "mobile.html"),
        ("/mobile.html", "mobile.html"),
        ("/admin", "admin.html"),
        ("/admin.html", "admin.html"),
    ):
        app.add_api_route(path, page(filename), include_in_schema=False)

    if FRONTEND_DIR.exists():
        app.mount("/", _NoCacheStaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")

    return app


app = create_app()
