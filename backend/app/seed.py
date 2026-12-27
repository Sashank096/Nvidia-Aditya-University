"""Seed local development sign-in accounts (or create a custom admin with --custom)."""
import sys
from datetime import datetime, timezone
from getpass import getpass
from .database import ensure_schema, SessionLocal
from .models import User
from .security import hash_password
from .services.applications import create_application_for_user

LOCAL_DEV_ACCOUNTS = [
    {
        "full_name": "NVIDIA CoE Admin",
        "institutional_id": "ADMIN",
        "email": "admin@aditya.ac.in",
        "phone": "9999999999",
        "department": "NVIDIA CoE",
        "role": "Admin",
        "designation": "Centre Coordinator",
        "password": "Admin@NvidiaCoE2026",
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


def seed_custom_admin():
    ensure_schema()
    with SessionLocal() as db:
        if db.query(User).filter_by(role="Admin", is_active=True).first():
            raise SystemExit("An active administrator already exists.")
        email = input("Admin email: ").strip().lower()
        pw = getpass("Password (12+ characters): ")
        if len(pw) < 12:
            raise SystemExit("Password must be at least 12 characters.")
        full_name = input("Full name: ").strip() or "NVIDIA CoE Admin"
        db.add(
            User(
                full_name=full_name,
                institutional_id="ADMIN",
                email=email,
                phone="-",
                department="NVIDIA CoE",
                role="Admin",
                hashed_password=hash_password(pw),
                is_active=True,
                is_approved=True,
                email_verified=True,
                email_verified_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
        print(f"Custom administrator created: {email}")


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
                if not exists.email_verified:
                    exists.email_verified = True
                    exists.email_verified_at = now
                    db.commit()
                if exists.role != "Admin":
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
    if "--custom" in sys.argv:
        seed_custom_admin()
    else:
        seed_local_accounts()

