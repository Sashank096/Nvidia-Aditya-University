from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


def test_vercel_seed_preserves_foreign_key_users_and_real_applicants(tmp_path, monkeypatch):
    from app import seed
    from app.database import Base
    from app.models import (
        ApplicationTimeline,
        Notification,
        ProgrammeApplication,
        User,
    )

    engine = create_engine(f"sqlite:///{tmp_path / 'seed.db'}")
    Base.metadata.create_all(bind=engine)
    test_sessions = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    monkeypatch.setattr(seed, "SessionLocal", test_sessions)
    monkeypatch.setattr(seed, "ensure_schema", lambda: None)
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.delenv("LOCAL_ADMIN_PASSWORD", raising=False)

    with test_sessions() as db:
        test_user = User(
            full_name="Local Student Test",
            institutional_id="25B11AI001",
            email="student@adityauniversity.in",
            phone="9876543210",
            department="AI & ML",
            role="Student",
            hashed_password="not-a-real-password",
        )
        applicant = User(
            full_name="Real Applicant",
            institutional_id="25B11AIA75",
            email="25b11aia75@adityauniversity.in",
            phone="9876543210",
            department="AI & ML",
            role="Student",
            hashed_password="not-a-real-password",
        )
        db.add_all([test_user, applicant])
        db.flush()
        application = ProgrammeApplication(
            application_id="APP-2026-0001",
            user_id=test_user.id,
            full_name=test_user.full_name,
            institutional_id=test_user.institutional_id,
            email=test_user.email,
            phone=test_user.phone,
            department=test_user.department,
            role=test_user.role,
        )
        db.add(application)
        db.flush()
        db.add_all(
            [
                ApplicationTimeline(
                    application_pk=application.id,
                    stage_key="SUBMITTED",
                    stage_title="Application Submitted",
                    description="Test application.",
                ),
                Notification(
                    user_id=test_user.id,
                    title="Test notification",
                    message="Referenced user must be retained.",
                ),
            ]
        )
        db.commit()
        applicant_id = applicant.id
        test_user_id = test_user.id

    seed.seed_local_accounts()

    with test_sessions() as db:
        retained_test_user = db.get(User, test_user_id)
        assert retained_test_user is not None
        assert retained_test_user.is_active is False
        assert retained_test_user.is_approved is False
        assert db.query(ProgrammeApplication).filter_by(user_id=test_user_id).count() == 0
        assert db.query(ApplicationTimeline).count() == 0
        assert db.query(Notification).filter_by(user_id=test_user_id).count() == 1
        assert db.get(User, applicant_id) is not None
        assert db.query(User).filter(
            User.email.in_([seed.PRIMARY_ADMIN_EMAIL, seed.SECONDARY_ADMIN_EMAIL])
        ).count() == 0

    engine.dispose()


def test_vercel_seed_uses_only_configured_admin_password(tmp_path, monkeypatch):
    from app import seed
    from app.database import Base
    from app.models import User
    from app.security import verify_password

    engine = create_engine(f"sqlite:///{tmp_path / 'production-seed.db'}")
    Base.metadata.create_all(bind=engine)
    test_sessions = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    monkeypatch.setattr(seed, "SessionLocal", test_sessions)
    monkeypatch.setattr(seed, "ensure_schema", lambda: None)
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("LOCAL_ADMIN_PASSWORD", "LocalTestOnly!2026")

    seed.seed_local_accounts()

    with test_sessions() as db:
        admins = db.query(User).filter_by(role="Admin").all()
        assert len(admins) == 2
        assert all(verify_password("LocalTestOnly!2026", admin.hashed_password) for admin in admins)

    engine.dispose()
