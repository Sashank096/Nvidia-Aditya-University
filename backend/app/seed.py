"""Seed local development sign-in accounts with the fixed Administrator account."""
import os
from datetime import datetime, timezone
from .database import ensure_schema, SessionLocal
from .models import User
from .security import hash_password
from .services.applications import create_application_for_user

FIXED_ADMIN_EMAIL = "25b11aia75@adityauniversity.in"

LOCAL_DEV_ACCOUNTS = [
    {
        "full_name": "Aditya University CoE Admin",
        "institutional_id": "ADMIN",
        "email": FIXED_ADMIN_EMAIL,
        "phone": "9999999999",
        "department": "NVIDIA CoE",
        "role": "Admin",
        "designation": "Fixed Centre Administrator",
        "password": os.getenv("LOCAL_ADMIN_PASSWORD", "LocalDevAdmin@2026"),
    },
    {
        "full_name": "Local Student Test",
        "institutional_id": "25B11AI001",
        "email": "student@adityauniversity.in",
        "phone": "9876543210",
        "department": "AI & ML",
        "role": "Student",
        "academic_year": "3rd Year",
        "programme_track": "NVIDIA CoE DGX B200 Programme",
        "area_of_interest": "Generative AI, Large Language Models",
        "technical_skills": "Python, PyTorch, CUDA",
        "password": "Student@NvidiaCoE2026",
    },
    {
        "full_name": "Local Faculty Mentor",
        "institutional_id": "FAC001",
        "email": "faculty@adityauniversity.in",
        "phone": "9876543211",
        "department": "AI & ML",
        "role": "Faculty",
        "designation": "Faculty Mentor",
        "programme_track": "Faculty Research & AI Enterprise Cohort",
        "area_of_interest": "Deep Learning, Computer Vision",
        "technical_skills": "PyTorch, TensorRT, Distributed Training",
        "password": "Faculty@NvidiaCoE2026",
    },
]


def seed_local_accounts():
    ensure_schema()
    with SessionLocal() as db:
        created = []
        now = datetime.now(timezone.utc)
        for acc in LOCAL_DEV_ACCOUNTS:
            exists = (
                db.query(User)
                .filter((User.email == acc["email"]) | (User.institutional_id == acc["institutional_id"]))
                .first()
            )
            if exists:
                if acc["role"] == "Admin":
                    exists.email = FIXED_ADMIN_EMAIL
                    exists.role = "Admin"
                    exists.is_active = True
                    exists.is_approved = True
                    exists.email_verified = True
                    exists.email_verified_at = exists.email_verified_at or now
                    if os.getenv("LOCAL_ADMIN_PASSWORD"):
                        exists.hashed_password = hash_password(os.environ["LOCAL_ADMIN_PASSWORD"])
                    db.commit()
                    continue
                if not exists.email_verified:
                    exists.email_verified = True
                    exists.email_verified_at = now
                    db.commit()
                create_application_for_user(db, exists, send_email=False)
                continue
            data = {k: v for k, v in acc.items() if k != "password"}
            u = User(
                **data,
                hashed_password=hash_password(acc["password"]),
                is_active=True,
                is_approved=True,
                email_verified=True,
                email_verified_at=now,
            )
            db.add(u)
            db.commit()
            db.refresh(u)
            if u.role != "Admin":
                create_application_for_user(db, u, send_email=False)
            created.append(f"{acc['role']}: {acc['email']}")
        if created:
            print("Seeded local accounts -> " + ", ".join(created))
        else:
            print("Local development accounts already exist.")


if __name__ == "__main__":
    seed_local_accounts()

