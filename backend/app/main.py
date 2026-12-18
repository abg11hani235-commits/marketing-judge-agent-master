"""FastAPI application factory, CORS middleware, lifespan, and router registration."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import analyze, competitors, health, simulate
from app.core.config import get_settings

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    logger.info(
        "Starting %s API (CORS origins=%s)",
        settings.SERVICE_NAME,
        settings.cors_origins,
    )
    yield
    logger.info("Shutting down %s API", settings.SERVICE_NAME)


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="MarginJudge AI API",
        version="1.0.0",
        description="Unit-economics protected DTC pricing intelligence engine.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health.router, prefix="/api")
    application.include_router(simulate.router, prefix="/api")
    application.include_router(competitors.router, prefix="/api")
    application.include_router(analyze.router, prefix="/api")

    return application


app = create_app()
