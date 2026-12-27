"""Programme application lifecycle, unique APP-ID generation, and meaningful milestone tracking."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from sqlalchemy.orm import Session

from ..models import ApplicationTimeline, Notification, ProgrammeApplication, User
from .mailer import send_application_submitted_email

ALLOWED_APPLICATION_STATUSES = [
    "Received by Admin",
    "Under Review",
    "On Process",
    "Approved",
    "Rejected",
]


def _mask_email(email: str) -> str:
    if "@" not in (email or ""):
        return "***"
    local, domain = email.split("@", 1)
    prefix = local[:3] if len(local) > 3 else local[:1]
    return f"{prefix}***@{domain}"


def _next_application_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"APP-{year}-"
    existing = (
        db.query(ProgrammeApplication)
        .filter(ProgrammeApplication.application_id.like(f"{prefix}%"))
        .count()
    )
    seq = existing + 1
    while True:
        candidate = f"{prefix}{seq:04d}"
        if not db.query(ProgrammeApplication).filter_by(application_id=candidate).first():
            return candidate
        seq += 1


def create_application_for_user(
    db: Session,
    user: User,
    send_email: bool = True,
) -> tuple[ProgrammeApplication, bool, dict[str, Any] | None]:
    """Create a ProgrammeApplication with APP-ID and initial Admin queue milestone if not already present."""
    existing = db.query(ProgrammeApplication).filter_by(user_id=user.id).first()
    if existing:
        return existing, False, None

    app_id = _next_application_id(db)
    app_rec = ProgrammeApplication(
        application_id=app_id,
        user_id=user.id,
        full_name=user.full_name,
        institutional_id=user.institutional_id,
        email=user.email,
        phone=user.phone,
        department=user.department,
        role=user.role,
        academic_year=user.academic_year,
        designation=user.designation,
        programme_track=user.programme_track or "NVIDIA CoE DGX B200 Programme",
        area_of_interest=user.area_of_interest,
        technical_skills=user.technical_skills,
        email_verified=bool(user.email_verified),
        status="Approved" if user.is_approved else "Received by Admin",
        approval_email_sent=bool(user.is_approved),
    )
    db.add(app_rec)
    db.flush()

    db.add(
        ApplicationTimeline(
            application_pk=app_rec.id,
            stage_key="EMAIL_VERIFIED",
            stage_title="Application Submitted & Outlook Email Verified",
            description=f"Outlook (.in) email {user.email} verified using 6-digit OTP and programme application submitted.",
            actor_email=user.email,
        )
    )
    db.add(
        ApplicationTimeline(
            application_pk=app_rec.id,
            stage_key="RECEIVED_BY_ADMIN",
            stage_title="Admin Has Received Your Application",
            description=f"Application {app_id} entered the NVIDIA CoE Administrator review queue.",
            actor_email="system@adityauniversity.in",
        )
    )
    if user.is_approved:
        db.add(
            ApplicationTimeline(
                application_pk=app_rec.id,
                stage_key="APPROVED",
                stage_title="Programme Registration Approved",
                description="Programme registration is approved.",
                actor_email="admin@aditya.ac.in",
            )
        )

    mail_res: dict[str, Any] | None = None
    if send_email:
        mail_res = send_application_submitted_email(app_rec)
        app_rec.confirmation_email_sent = bool(mail_res.get("sent"))
        db.add(
            Notification(
                user_id=user.id,
                title=f"Application Submitted — {app_id}",
                message=(
                    f"Your NVIDIA CoE programme application ({app_id}) is complete and being tracked. "
                    f"Current stage: {app_rec.status}."
                ),
            )
        )

    db.commit()
    db.refresh(app_rec)
    return app_rec, True, mail_res


def build_meaningful_steps(app_rec: ProgrammeApplication) -> list[dict[str, Any]]:
    """Produce a clear 4-step milestone progression for applicants and public tracking."""
    by_key = {t.stage_key: t for t in (app_rec.timeline or [])}
    status = app_rec.status or "Received by Admin"

    step1_ts = by_key.get("EMAIL_VERIFIED").created_at if by_key.get("EMAIL_VERIFIED") else app_rec.created_at
    step2_ts = by_key.get("RECEIVED_BY_ADMIN").created_at if by_key.get("RECEIVED_BY_ADMIN") else app_rec.created_at
    process_ev = by_key.get("ON_PROCESS") or by_key.get("UNDER_REVIEW")
    decision_ev = by_key.get("APPROVED") or by_key.get("REJECTED")

    in_process = status in ("Under Review", "On Process")
    decided = status in ("Approved", "Rejected")

    steps = [
        {
            "key": "EMAIL_VERIFIED",
            "label": "Email Verified & Submitted",
            "description": "Outlook (.in) email verified via 6-digit code and application registered.",
            "state": "done",
            "timestamp": step1_ts,
        },
        {
            "key": "RECEIVED_BY_ADMIN",
            "label": "Admin Has Received Your Application",
            "description": "Your application has arrived in the NVIDIA CoE Admin console for manual verification.",
            "state": "done" if (in_process or decided) else "active",
            "timestamp": step2_ts,
        },
        {
            "key": "ON_PROCESS",
            "label": "On Process · Coordinator Review",
            "description": (
                process_ev.description
                if process_ev
                else "Coordinator is reviewing your roll/faculty ID, department, and programme eligibility."
            ),
            "state": "done" if decided else ("active" if in_process else "pending"),
            "timestamp": process_ev.created_at if process_ev else None,
        },
        {
            "key": "DECISION",
            "label": (
                "Programme Registration Approved"
                if status == "Approved"
                else ("Application Not Approved" if status == "Rejected" else "Final Admin Approval")
            ),
            "description": (
                "Approved! Official proof of programme registration has been sent to your Outlook email."
                if status == "Approved"
                else (
                    app_rec.admin_remarks or "Application was declined by the administrator."
                    if status == "Rejected"
                    else "Awaiting final manual Admin approval. Approval email serves as programme entry proof."
                )
            ),
            "state": "done" if status == "Approved" else ("rejected" if status == "Rejected" else "pending"),
            "timestamp": decision_ev.created_at if decision_ev else app_rec.reviewed_at,
        },
    ]
    return steps


def app_out(app_rec: ProgrammeApplication, public_masked: bool = False) -> dict[str, Any]:
    timeline_items = [
        {
            "id": t.id,
            "stage_key": t.stage_key,
            "stage_title": t.stage_title,
            "description": t.description,
            "actor_email": _mask_email(t.actor_email or "") if public_masked else t.actor_email,
            "created_at": t.created_at,
        }
        for t in (app_rec.timeline or [])
    ]
    status_descriptions = {
        "Received by Admin": "Admin has received your application and placed it in the manual verification queue.",
        "Under Review": "Your application is currently under review by the NVIDIA CoE coordinator.",
        "On Process": "Your application is on process — verifying eligibility and allocating programme seat.",
        "Approved": "Your programme registration is approved! Your confirmation email is proof of programme registration.",
        "Rejected": "Your application was not approved. Please check coordinator remarks.",
    }
    base = {
        "id": app_rec.id,
        "application_id": app_rec.application_id,
        "reference": app_rec.application_id,
        "kind": "Programme Entry Registration",
        "title": app_rec.programme_track or "NVIDIA CoE DGX B200 Programme",
        "full_name": app_rec.full_name,
        "institutional_id": app_rec.institutional_id,
        "email": _mask_email(app_rec.email) if public_masked else app_rec.email,
        "department": app_rec.department,
        "role": app_rec.role,
        "academic_year": app_rec.academic_year,
        "designation": app_rec.designation,
        "programme_track": app_rec.programme_track,
        "email_verified": app_rec.email_verified,
        "status": app_rec.status,
        "status_summary": status_descriptions.get(app_rec.status, app_rec.status),
        "remarks": app_rec.admin_remarks or status_descriptions.get(app_rec.status, ""),
        "admin_remarks": app_rec.admin_remarks,
        "confirmation_email_sent": app_rec.confirmation_email_sent,
        "approval_email_sent": app_rec.approval_email_sent,
        "reviewed_at": app_rec.reviewed_at,
        "created_at": app_rec.created_at,
        "updated_at": app_rec.updated_at,
        "steps": build_meaningful_steps(app_rec),
        "timeline": timeline_items,
    }
    if not public_masked:
        base["phone"] = app_rec.phone
        base["area_of_interest"] = app_rec.area_of_interest
        base["technical_skills"] = app_rec.technical_skills
        base["user_id"] = app_rec.user_id
    return base
