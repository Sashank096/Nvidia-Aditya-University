"""Seed local development sign-in accounts with the fixed Administrator account."""
import os
from datetime import datetime, timezone
from .database import ensure_schema, SessionLocal
from .models import User, ProgrammeApplication, ApplicationTimeline
from .security import hash_password
from .services.applications import create_application_for_user

PRIMARY_ADMIN_EMAIL = "sathisashankreddy@gmail.com"
SECONDARY_ADMIN_EMAIL = "mvmanikantareddy2008@gmail.com"

LOCAL_DEV_ACCOUNTS = [
    {
        "full_name": "S.N.V. Sashank Reddy",
        "institutional_id": "ADMIN-SASHANK",
        "email": PRIMARY_ADMIN_EMAIL,
        "phone": "9999999999",
        "department": "NVIDIA CoE",
        "role": "Admin",
        "designation": "Centre Administrator",
        "password": os.getenv("LOCAL_ADMIN_PASSWORD", "LocalDevAdmin@2026"),
    },
    {
        "full_name": "M.V. Manikanta Reddy",
        "institutional_id": "ADMIN-MANIKANTA",
        "email": SECONDARY_ADMIN_EMAIL,
        "phone": "9999999998",
        "department": "NVIDIA CoE",
        "role": "Admin",
        "designation": "Centre Administrator",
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
        is_vercel = bool(os.environ.get("VERCEL"))
        admin_password = os.getenv("LOCAL_ADMIN_PASSWORD", "").strip()
        if is_vercel:
            test_users = db.query(User).filter(
                User.email.in_(["student@adityauniversity.in", "faculty@adityauniversity.in"])
            ).all()
            for test_user in test_users:
                application_ids = [
                    application_id
                    for (application_id,) in db.query(ProgrammeApplication.id)
                    .filter_by(user_id=test_user.id)
                    .all()
                ]
                if application_ids:
                    db.query(ApplicationTimeline).filter(
                        ApplicationTimeline.application_pk.in_(application_ids)
                    ).delete(synchronize_session=False)
                    db.query(ProgrammeApplication).filter(
                        ProgrammeApplication.id.in_(application_ids)
                    ).delete(synchronize_session=False)
                test_user.is_active = False
                test_user.is_approved = False
            db.commit()
            if not admin_password:
                db.query(User).filter(
                    (User.email.in_([PRIMARY_ADMIN_EMAIL, SECONDARY_ADMIN_EMAIL]))
                    | (User.institutional_id.in_(["ADMIN-SASHANK", "ADMIN-MANIKANTA"]))
                ).update({"is_active": False}, synchronize_session=False)
                db.commit()
                return
        else:
            old_fixed_admin = db.query(User).filter(
                (User.email == "25b11aia75@adityauniversity.in") |
                (User.institutional_id == "ADMIN")
            ).first()
            if old_fixed_admin and old_fixed_admin.email not in (PRIMARY_ADMIN_EMAIL, SECONDARY_ADMIN_EMAIL):
                db.delete(old_fixed_admin)
                db.commit()
        for acc in LOCAL_DEV_ACCOUNTS:
            if is_vercel and acc["role"] != "Admin":
                continue
            exists = (
                db.query(User)
                .filter((User.email == acc["email"]) | (User.institutional_id == acc["institutional_id"]))
                .first()
            )
            if exists:
                if acc["role"] == "Admin":
                    exists.full_name = acc["full_name"]
                    exists.institutional_id = acc["institutional_id"]
                    exists.email = acc["email"]
                    exists.role = "Admin"
                    exists.is_active = True
                    exists.is_approved = True
                    exists.email_verified = True
                    exists.email_verified_at = exists.email_verified_at or now
                    if admin_password:
                        exists.hashed_password = hash_password(admin_password)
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
                hashed_password=hash_password(admin_password if is_vercel else acc["password"]),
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

