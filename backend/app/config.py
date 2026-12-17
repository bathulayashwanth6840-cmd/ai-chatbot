import os
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlparse
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _parse_origins(raw: str) -> list[str]:
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def _is_local_url(url: str) -> bool:
    if not url:
        return False
    host = (urlparse(url).hostname or "").lower()
    return host in {"localhost", "127.0.0.1", "0.0.0.0", "hindsight"}


def _normalize_database_url(raw: str) -> str:
    url = raw.strip()
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


@dataclass(frozen=True)
class Settings:
    groq_api_key: str = os.getenv("GROQ_API_KEY", "").strip()
    groq_model: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()
    hindsight_base_url: str = (
        os.getenv("HINDSIGHT_BASE_URL", "https://api.hindsight.vectorize.io")
        .strip()
        .rstrip("/")
        or "https://api.hindsight.vectorize.io"
    )
    hindsight_api_key: str = os.getenv("HINDSIGHT_API_KEY", "").strip()
    hindsight_bank_id: str = os.getenv("HINDSIGHT_BANK_ID", "supportiq").strip() or "supportiq"
    hindsight_timeout_seconds: float = float(
        os.getenv("HINDSIGHT_TIMEOUT_SECONDS", "15.0")
    )
    database_url: str = _normalize_database_url(
        os.getenv(
            "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'supportiq.db').as_posix()}"
        )
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _parse_origins(
            os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        )
    )
    cors_origin_regex: str | None = (
        os.getenv("CORS_ORIGIN_REGEX", "").strip() or None
    )

    @property
    def groq_enabled(self) -> bool:
        return bool(self.groq_api_key)

    @property
    def hindsight_enabled(self) -> bool:
        if not self.hindsight_base_url:
            return False
        return bool(self.hindsight_api_key) or _is_local_url(self.hindsight_base_url)


settings = Settings()
