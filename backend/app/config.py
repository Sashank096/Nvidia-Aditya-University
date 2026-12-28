from pathlib import Path
import os
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./nvidia_coe.db"
    SECRET_KEY: str = "development-only-local-secret-key-please-override-32chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    REGISTRATION_APPROVAL_REQUIRED: bool = True
    PUBLIC_REGISTRATION_URL: str = "http://localhost:5173/register"
    APP_PUBLIC_URL: str = "https://nvidia-aditya-university.vercel.app"
    UPLOAD_DIR: str = "uploads"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "coe-media"
    APP_ENV: str = "development"
    ENFORCE_OUTLOOK_IN_EMAIL: bool = True
    ALLOWED_OUTLOOK_IN_DOMAINS: str = "adityauniversity.in"
    VERIFY_OUTLOOK_MX: bool = True
    OTP_EXPIRE_MINUTES: int = 10
    MAIL_PROVIDER: str = "gmail_smtp"
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    model_config = SettingsConfigDict(env_file=(str(_ROOT_ENV), "../.env", ".env"), extra="ignore")

settings = Settings()
if os.environ.get("VERCEL") and settings.DATABASE_URL.startswith("sqlite"):
    settings.DATABASE_URL = "sqlite:////tmp/nvidia_coe.db"

