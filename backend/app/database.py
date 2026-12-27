from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from .config import settings
connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
class Base(DeclarativeBase): pass

def ensure_schema():
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    if not inspector.has_table("users"):
        return
    cols = {c["name"] for c in inspector.get_columns("users")}
    is_sqlite = settings.DATABASE_URL.startswith("sqlite")
    bool_default_0 = "INTEGER DEFAULT 0" if is_sqlite else "BOOLEAN DEFAULT FALSE"
    dt_type = "DATETIME" if is_sqlite else "DATETIME"
    additions = [
        ("programme_track", "VARCHAR(160)"),
        ("email_verified", bool_default_0),
        ("email_verified_at", dt_type),
        ("verification_code_hash", "VARCHAR(255)"),
        ("verification_code_expires_at", dt_type),
    ]
    with engine.begin() as conn:
        for col_name, col_type in additions:
            if col_name not in cols:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"))

def get_db():
    db=SessionLocal()
    try: yield db
    finally: db.close()

