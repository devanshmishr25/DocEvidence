from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_PARENTS = Path(__file__).resolve().parents
_ROOT_ENV = (_PARENTS[4] if len(_PARENTS) > 4 else _PARENTS[-1]) / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_ENV), ".env"),
        extra="ignore",
    )

    app_name: str = "DocuMind AI Service"
    ai_service_port: int = 8000
    internal_service_token: str = "change_me_internal_ai_service_shared_secret"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "gemini-embedding-001"
    tesseract_cmd: str = "tesseract"
    max_file_size_bytes: int = 15 * 1024 * 1024
    request_timeout_seconds: float = 55.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
