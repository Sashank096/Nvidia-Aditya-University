from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./nvidia_coe.db"
    SECRET_KEY: str = "development-only-local-secret-key-please-override-32chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    REGISTRATION_APPROVAL_REQUIRED: bool = False
    PUBLIC_REGISTRATION_URL: str = "http://localhost:5173/register"
    UPLOAD_DIR: str = "uploads"
    model_config = SettingsConfigDict(env_file=(str(_ROOT_ENV), "../.env", ".env"), extra="ignore")

settings = Settings()
