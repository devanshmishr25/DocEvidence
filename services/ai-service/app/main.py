from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routes import router
from app.core.config import get_settings
from app.core.logging import logger

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if not settings.gemini_api_key.strip():
        logger.warning(
            "GEMINI_API_KEY is not set; AI extraction/embeddings will return 503 AI_PROVIDER_NOT_CONFIGURED."
        )
    if settings.internal_service_token.startswith("change_me_"):
        logger.warning("INTERNAL_SERVICE_TOKEN is using a placeholder default value.")
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    docs_url="/docs",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.include_router(router)
