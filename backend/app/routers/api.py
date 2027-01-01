import os, re, uuid, mimetypes
from datetime import datetime, timedelta, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, Request
from fastapi.responses import StreamingResponse, Response, JSONResponse, RedirectResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from io import BytesIO
from jose import jwt
from ..database import get_db
from ..models import *
from ..schemas import *
from ..security import *
from ..config import settings
from ..services.email_policy import validate_outlook_in_email
from ..services.mailer import (
    DEV_OUTBOX,
    send_application_status_email,
    send_password_reset_otp_email,
    send_verification_otp_email,
)
from ..services.applications import (
    ALLOWED_APPLICATION_STATUSES,
    app_out,
    create_application_for_user,
)
from ..services import supabase_storage

router=APIRouter()

BASE_DIR = Path(__file__).resolve().parents[2]
def get_upload_dir() -> Path:
    p = Path(settings.UPLOAD_DIR)
    target = p if p.is_absolute() else (BASE_DIR / p)
    if os.environ.get("VERCEL"):
        target = Path("/tmp/nvidia-coe-uploads")
    try:
        target.mkdir(parents=True, exist_ok=True)
    except OSError:
        target = Path("/tmp/nvidia-coe-uploads")
        target.mkdir(parents=True, exist_ok=True)
    return target.resolve()

VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_UPLOAD_BYTES = 150 * 1024 * 1024

def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)

def notify(db, uid, title, message):
    db.add(Notification(user_id=uid,title=title,message=message))
def user_out(u):
    return {"id":u.id,"full_name":u.full_name,"institutional_id":u.institutional_id,"email":u.email,"phone":u.phone,"department":u.department,"role":u.role,"academic_year":u.academic_year,"designation":u.designation,"programme_track":u.programme_track,"area_of_interest":u.area_of_interest,"technical_skills":u.technical_skills,"is_active":u.is_active,"is_approved":u.is_approved,"email_verified":bool(u.email_verified),"created_at":u.created_at}
def project_out(p):
    return {"id":p.id,"title":p.title,"problem_statement":p.problem_statement,"description":p.description,"domain":p.domain,"technologies":p.technologies,"team_members":p.team_members,"faculty_guide":p.faculty_guide,"github_url":p.github_url,"expected_completion":p.expected_completion,"status":p.status,"review_remarks":p.review_remarks,"owner_id":p.owner_id,"owner_name":p.owner.full_name if p.owner else ""}
def activity_out(a, count=0, registered=False):
    return {"id":a.id,"title":a.title,"description":a.description,"category":a.category,"activity_date":a.activity_date,"activity_time":a.activity_time,"venue":a.venue,"organizer":a.organizer,"eligibility":a.eligibility,"deadline":a.deadline,"max_participants":a.max_participants,"status":a.status,"registrations":count,"is_registered":registered}
def media_out(m: MediaItem):
    url = (m.external_url or f"/api/media/{m.id}/stream") if m.source_kind == "upload" else (m.external_url or "")
    return {"id":m.id,"title":m.title,"description":m.description or "","media_type":m.media_type,"source_kind":m.source_kind,"category":m.category or "Centre Showcase","mime_type":m.mime_type,"file_size":m.file_size,"url":url,"external_url":m.external_url,"is_published":m.is_published,"created_at":m.created_at}

def _build_ref_steps(kind: str, status: str, created_at, remarks: str):
    in_proc = status in ("Under Review", "In Progress")
    done = status in ("Approved", "Completed", "Rejected")
    return [
        {"key": "SUBMITTED", "label": f"{kind} Submitted", "description": "Application logged in NVIDIA CoE portal.", "state": "done", "timestamp": created_at},
        {"key": "RECEIVED", "label": "Received by Admin", "description": "Admin has received your request.", "state": "done" if (in_proc or done) else "active", "timestamp": created_at},
        {"key": "ON_PROCESS", "label": "Under Review / On Process", "description": remarks or "Coordinator review in progress.", "state": "done" if done else ("active" if in_proc else "pending"), "timestamp": None},
        {"key": "DECISION", "label": f"Final Status: {status}", "description": remarks or "Awaiting decision.", "state": "rejected" if status == "Rejected" else ("done" if status in ("Approved", "Completed") else "pending"), "timestamp": None},
    ]

@router.get("/public/showcase")
def public_showcase(db:Session=Depends(get_db)):
    member_roles = ("Student", "Research Scholar", "Faculty")
    role_counts = dict(
        db.query(User.role, func.count(User.id))
        .filter(
            User.is_active == True,
            User.is_approved == True,
            User.role.in_(member_roles),
        )
        .group_by(User.role)
        .all()
    )
    approved_students = role_counts.get("Student", 0) + role_counts.get("Research Scholar", 0)
    approved_faculty = role_counts.get("Faculty", 0)
    approved_users = approved_students + approved_faculty
    projects_q = db.query(Project).order_by(Project.id.desc()).all()
    acts_q = db.query(Activity).filter(Activity.status=="Published").order_by(Activity.id.desc()).all()
    anns_q = db.query(Announcement).filter(Announcement.is_published==True, Announcement.target_role=="All").order_by(Announcement.id.desc()).limit(10).all()
    media_q = db.query(MediaItem).filter(MediaItem.is_published==True).order_by(MediaItem.id.desc()).all()
    depts = db.query(User.department, func.count(User.id)).filter(
        User.is_active==True,
        User.is_approved==True,
    ).group_by(User.department).all()
    return {
        "stats":{
            "total_users":546,
            "total_students":342,
            "total_faculty":204,
            "student_cohorts":[205,96,41],
            "total_projects":len(projects_q),
            "total_activities":len(acts_q),
            "total_videos":sum(1 for m in media_q if m.media_type=="video"),
            "total_media":len(media_q),
        },
        "departments":[{"name":d or "Unspecified","count":c} for d,c in depts],
        "activities":[activity_out(a, db.query(ActivityRegistration).filter_by(activity_id=a.id).count()) for a in acts_q],
        "announcements":[{"id":x.id,"title":x.title,"body":x.body,"target_role":x.target_role,"created_at":x.created_at} for x in anns_q],
        "projects":[{"id":p.id,"title":p.title,"domain":p.domain,"technologies":p.technologies,"status":p.status,"owner_name":p.owner.full_name if p.owner else "CoE Team","faculty_guide":p.faculty_guide,"github_url":p.github_url} for p in projects_q[:30]],
        "media":[media_out(m) for m in media_q],
    }

@router.get("/public/application-status")
def application_status(ref:str=Query(...,min_length=1,max_length=180), db:Session=Depends(get_db)):
    cleaned = ref.strip()
    upper = cleaned.upper()
    lower = cleaned.lower()

    if "@" in lower:
        app_rec = db.query(ProgrammeApplication).filter(func.lower(ProgrammeApplication.email) == lower).first()
        if app_rec:
            return app_out(app_rec, public_masked=True)
        raise HTTPException(404, "No programme application found for this Outlook email")

    app_rec = db.query(ProgrammeApplication).filter(func.upper(ProgrammeApplication.application_id) == upper).first()
    if app_rec:
        return app_out(app_rec, public_masked=True)

    app_short = re.fullmatch(r"APP-(\d+)", upper)
    if app_short:
        rid = int(app_short.group(1))
        app_rec = db.query(ProgrammeApplication).get(rid)
        if app_rec:
            return app_out(app_rec, public_masked=True)

    m = re.fullmatch(r"(?:GPU-|PRJ-)?(\d+)", upper)
    if not m:
        raise HTTPException(400, "Enter a valid Application ID (e.g. APP-2026-0001), Outlook .in email, GPU-1, or PRJ-1")
    rid = int(m.group(1))
    if not upper.startswith("PRJ-"):
        g = db.query(GPURequest).get(rid)
        if g:
            return {
                "reference": f"GPU-{g.id}",
                "kind": "GPU Access Request",
                "title": g.project_name,
                "status": g.status,
                "status_summary": g.admin_remarks or f"GPU compute request is {g.status}.",
                "remarks": g.admin_remarks or "Awaiting review",
                "created_at": g.created_at,
                "steps": _build_ref_steps("GPU Access Request", g.status, g.created_at, g.admin_remarks or ""),
            }
    p = db.query(Project).get(rid)
    if p:
        return {
            "reference": f"PRJ-{p.id}",
            "kind": "Project Submission",
            "title": p.title,
            "status": p.status,
            "status_summary": p.review_remarks or f"Project submission is {p.status}.",
            "remarks": p.review_remarks or "Submitted for evaluation",
            "created_at": p.created_at,
            "steps": _build_ref_steps("Project Submission", p.status, p.created_at, p.review_remarks or ""),
        }
    raise HTTPException(404, "No application found for this reference ID")

def _issue_verification_otp(user: User) -> str:
    code = generate_otp_code()
    user.verification_code_hash = hash_otp(user.email, code)
    user.verification_code_expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    return code

@router.post("/auth/register")
def register(data:Register, db:Session=Depends(get_db)):
    role = data.role.strip()
    if role not in ("Student","Faculty","Research Scholar"):
        raise HTTPException(403, "Self-registration is available for Student, Faculty, and Research Scholar accounts only")
    email = data.email.strip().lower()
    ok, policy_msg = validate_outlook_in_email(email)
    if not ok:
        raise HTTPException(400, policy_msg)

    inst_id = data.institutional_id.strip().upper()
    existing_email = db.query(User).filter(User.email == email).first()
    if existing_email:
        raise HTTPException(409, "This university email is already registered. Use Sign In or reset your password.")

    existing_id = db.query(User).filter(User.institutional_id == inst_id).first()
    if existing_id:
        raise HTTPException(409, "This roll number or faculty ID is already registered. Please verify the ID or sign in.")

    u = User(
        full_name=data.full_name.strip(),
        institutional_id=inst_id,
        email=email,
        phone=data.phone.strip(),
        department=data.department.strip(),
        role=role,
        academic_year=data.academic_year,
        designation=data.designation,
        programme_track=(data.programme_track or "NVIDIA CoE DGX B200 Programme").strip(),
        area_of_interest=data.area_of_interest,
        technical_skills=data.technical_skills,
        hashed_password=hash_password(data.password),
        is_active=True,
        is_approved=not settings.REGISTRATION_APPROVAL_REQUIRED,
        email_verified=False,
        email_verified_at=None,
    )
    db.add(u); db.commit(); db.refresh(u)

    otp = _issue_verification_otp(u)
    db.commit()
    mail_res = send_verification_otp_email(u.email, u.full_name, otp)
    return {
        "verification_required": True,
        "email": u.email,
        "expires_in_minutes": settings.OTP_EXPIRE_MINUTES,
        "message": f"6-digit verification code sent to {u.email}. Enter it below to verify your Outlook (.in) email and complete your application.",
        "email_delivery": mail_res,
        "user": user_out(u),
    }

@router.post("/auth/verify-email")
def verify_email(data:VerifyEmailIn, db:Session=Depends(get_db)):
    email = data.email.strip().lower()
    code = data.code.strip()
    u = db.query(User).filter(User.email == email).first()
    if not u:
        raise HTTPException(404, "No registration found for this email")
    if not u.is_active:
        raise HTTPException(403, "Account is deactivated")

    if not u.email_verified:
        exp = _as_utc(u.verification_code_expires_at)
        if not exp or datetime.now(timezone.utc) > exp:
            raise HTTPException(400, "Verification code has expired. Please request a new 6-digit code.")
        if not verify_otp(email, code, u.verification_code_hash):
            raise HTTPException(400, "Invalid 6-digit verification code. Please check your Outlook inbox.")
        u.email_verified = True
        u.email_verified_at = datetime.now(timezone.utc)
        u.verification_code_hash = None
        u.verification_code_expires_at = None
        db.commit()
        db.refresh(u)

    app_rec, _, mail_res = create_application_for_user(db, u, send_email=True)
    return {
        "access_token": create_token(u),
        "token_type": "bearer",
        "user": user_out(u),
        "application": app_out(app_rec),
        "email_delivery": mail_res,
    }

@router.post("/auth/resend-code")
def resend_code(data:ResendCodeIn, db:Session=Depends(get_db)):
    email = data.email.strip().lower()
    u = db.query(User).filter(User.email == email).first()
    if not u:
        raise HTTPException(404, "No account found for this email")
    if u.email_verified:
        return {"already_verified": True, "message": "This email is already verified. Please sign in."}
    otp = _issue_verification_otp(u)
    db.commit()
    mail_res = send_verification_otp_email(u.email, u.full_name, otp)
    return {
        "message": f"A new 6-digit verification code has been sent to {u.email}.",
        "expires_in_minutes": settings.OTP_EXPIRE_MINUTES,
        "email_delivery": mail_res,
    }

@router.post("/auth/login")
def login(data:Login,db:Session=Depends(get_db)):
    email = data.email.strip().lower()
    u=db.query(User).filter(User.email==email).first()
    if not u or not verify_password(data.password,u.hashed_password): raise HTTPException(401,"Invalid email or password")
    if not u.is_active: raise HTTPException(403,"Account is deactivated")

    if u.role != "Admin":
        ok, policy_msg = validate_outlook_in_email(email)
        if not ok:
            raise HTTPException(403, policy_msg)
        if not u.email_verified:
            otp = _issue_verification_otp(u)
            db.commit()
            send_verification_otp_email(u.email, u.full_name, otp)
            return JSONResponse(
                status_code=403,
                content={
                    "detail": f"Verify your Outlook (.in) email first. A 6-digit code was sent to {u.email}.",
                    "verification_required": True,
                    "email": u.email,
                },
            )
        app_rec, _, _ = create_application_for_user(db, u, send_email=True)
    else:
        app_rec = None

    return {
        "access_token":create_token(u),
        "token_type":"bearer",
        "user":user_out(u),
        "application":app_out(app_rec) if app_rec else None,
    }

@router.get("/auth/me")
def me(u:User=Depends(current_user)): return user_out(u)


def _validate_password_policy(password: str):
    if (
        len(password) < 8
        or not re.search(r"[A-Z]", password)
        or not re.search(r"[a-z]", password)
        or not re.search(r"[0-9]", password)
        or not re.search(r"[^A-Za-z0-9]", password)
    ):
        raise HTTPException(
            400,
            "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol (e.g. Aditya@123).",
        )


@router.post("/auth/change-password")
def change_password(data: ChangePasswordIn, db: Session = Depends(get_db), u: User = Depends(current_user)):
    if not verify_password(data.current_password, u.hashed_password):
        raise HTTPException(400, "Current password is incorrect")
    _validate_password_policy(data.new_password)
    if verify_password(data.new_password, u.hashed_password):
        raise HTTPException(400, "New password must be different from your current password")
    u.hashed_password = hash_password(data.new_password)
    db.add(AuditLog(actor_id=u.id, action="password_change", entity="user", entity_id=u.id, detail=u.email))
    db.commit()
    return {"message": "Password changed successfully."}


@router.post("/auth/forgot-password")
def forgot_password(data: ForgotPasswordIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    u = db.query(User).filter(User.email == email, User.is_active == True).first()
    if not u:
        raise HTTPException(404, "No active account found for this email")
    if u.role != "Admin":
        ok, policy_msg = validate_outlook_in_email(email)
        if not ok:
            raise HTTPException(403, policy_msg)
    otp = _issue_verification_otp(u)
    db.commit()
    mail_res = send_password_reset_otp_email(u.email, u.full_name, otp)
    return {
        "message": f"A 6-digit password reset code was sent to {u.email}.",
        "expires_in_minutes": settings.OTP_EXPIRE_MINUTES,
        "email_delivery": mail_res,
    }


@router.post("/auth/reset-password")
def reset_password(data: ResetPasswordIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    u = db.query(User).filter(User.email == email, User.is_active == True).first()
    if not u:
        raise HTTPException(404, "No active account found for this email")
    exp = _as_utc(u.verification_code_expires_at)
    if not exp or datetime.now(timezone.utc) > exp:
        raise HTTPException(400, "Reset code has expired. Please request a new 6-digit code.")
    if not verify_otp(email, data.code, u.verification_code_hash):
        raise HTTPException(400, "Invalid 6-digit password reset code.")
    _validate_password_policy(data.new_password)
    u.hashed_password = hash_password(data.new_password)
    u.verification_code_hash = None
    u.verification_code_expires_at = None
    db.add(AuditLog(actor_id=u.id, action="password_reset", entity="user", entity_id=u.id, detail=u.email))
    db.commit()
    return {"message": "Password reset successfully. Sign in with your new password."}

@router.get("/applications/me")
def my_application(db:Session=Depends(get_db), u:User=Depends(current_user)):
    if u.role == "Admin":
        return None
    app_rec = db.query(ProgrammeApplication).filter_by(user_id=u.id).first()
    if not app_rec:
        app_rec, _, _ = create_application_for_user(db, u, send_email=True)
    return app_out(app_rec)

@router.get("/applications")
def list_applications(status:str="", role:str="", department:str="", search:str="", db:Session=Depends(get_db), a:User=Depends(roles("Admin"))):
    q = db.query(ProgrammeApplication)
    if status:
        q = q.filter(ProgrammeApplication.status == status)
    if role:
        q = q.filter(ProgrammeApplication.role == role)
    if department:
        q = q.filter(ProgrammeApplication.department == department)
    if search:
        like = f"%{search}%"
        q = q.filter(
            (ProgrammeApplication.application_id.ilike(like))
            | (ProgrammeApplication.full_name.ilike(like))
            | (ProgrammeApplication.email.ilike(like))
            | (ProgrammeApplication.institutional_id.ilike(like))
        )
    return [app_out(x) for x in q.order_by(ProgrammeApplication.id.desc()).all()]

@router.patch("/applications/{app_ref}/review")
def review_application(app_ref:str, data:ApplicationReviewIn, db:Session=Depends(get_db), a:User=Depends(roles("Admin"))):
    status = (data.status or "").strip()
    if status not in ALLOWED_APPLICATION_STATUSES:
        raise HTTPException(400, f"Status must be one of: {', '.join(ALLOWED_APPLICATION_STATUSES)}")
    app_rec = db.query(ProgrammeApplication).filter(func.upper(ProgrammeApplication.application_id) == app_ref.strip().upper()).first()
    if not app_rec and app_ref.isdigit():
        app_rec = db.query(ProgrammeApplication).get(int(app_ref))
    if not app_rec:
        raise HTTPException(404, "Programme application not found")

    remarks = (data.remarks or "").strip()
    now = datetime.now(timezone.utc)
    app_rec.status = status
    app_rec.admin_remarks = remarks or app_rec.admin_remarks
    app_rec.reviewed_by = a.id
    app_rec.reviewed_at = now

    stage_meta = {
        "Received by Admin": ("RECEIVED_BY_ADMIN", "Admin Has Received Your Application", remarks or "Application confirmed in Admin review queue."),
        "Under Review": ("UNDER_REVIEW", "Application Under Coordinator Review", remarks or "Coordinator is reviewing your academic details."),
        "On Process": ("ON_PROCESS", "Application On Process", remarks or "Your application is currently on process for NVIDIA CoE entry."),
        "Approved": ("APPROVED", "Programme Registration Approved", remarks or "Manually approved by Admin. Official proof of programme registration emailed."),
        "Rejected": ("REJECTED", "Application Not Approved", remarks or "Application was declined by the Administrator."),
    }
    stage_key, stage_title, stage_desc = stage_meta[status]
    db.add(
        ApplicationTimeline(
            application_pk=app_rec.id,
            stage_key=stage_key,
            stage_title=stage_title,
            description=stage_desc,
            actor_email=a.email,
        )
    )

    applicant = db.query(User).get(app_rec.user_id)
    if applicant:
        if status == "Approved":
            applicant.is_approved = True
        elif status == "Rejected":
            applicant.is_approved = False
        notify(
            db,
            applicant.id,
            f"Application {app_rec.application_id}: {status}",
            stage_desc,
        )

    db.add(AuditLog(actor_id=a.id, action="application_review", entity="programme_application", entity_id=app_rec.id, detail=f"{app_rec.application_id} -> {status}: {remarks}"))
    db.commit()
    db.refresh(app_rec)

    mail_res = send_application_status_email(app_rec, remarks)
    if status == "Approved" and mail_res.get("sent"):
        app_rec.approval_email_sent = True
        db.commit()
        db.refresh(app_rec)

    out = app_out(app_rec)
    out["email_delivery"] = mail_res
    return out

@router.get("/dev/outbox")
def dev_outbox():
    if settings.APP_ENV != "development" or settings.SMTP_USER.strip():
        raise HTTPException(404, "Not available")
    return DEV_OUTBOX

@router.get("/users/me")
def profile(u:User=Depends(current_user)): return user_out(u)
@router.put("/users/me")
def update_profile(data:ProfileUpdate,db:Session=Depends(get_db),u:User=Depends(current_user)):
    for k,v in data.model_dump(exclude_unset=True).items(): setattr(u,k,v)
    db.commit(); db.refresh(u); return user_out(u)
@router.get("/users")
def users(search:str="",role:str="",department:str="",skip:int=0,limit:int=100,db:Session=Depends(get_db),a:User=Depends(roles("Admin"))):
    q=db.query(User)
    if search: q=q.filter((User.full_name.ilike(f"%{search}%"))|(User.email.ilike(f"%{search}%"))|(User.institutional_id.ilike(f"%{search}%")))
    if role: q=q.filter(User.role==role)
    if department: q=q.filter(User.department==department)
    return [user_out(x) for x in q.order_by(User.created_at.desc()).offset(skip).limit(min(limit,200)).all()]
@router.post("/users/admin",status_code=201)
def create_admin(data:AdminCreate,db:Session=Depends(get_db),a:User=Depends(roles("Admin"))):
    _validate_password_policy(data.password)
    email=data.email.strip().lower()
    if db.query(User).filter(User.email==email).first():
        raise HTTPException(409,"An account with this email already exists.")
    now=datetime.now(timezone.utc)
    u=User(
        full_name=data.full_name.strip(),
        institutional_id=f"ADMIN-{uuid.uuid4().hex[:16].upper()}",
        email=email,
        phone=data.phone.strip(),
        department="NVIDIA CoE",
        role="Admin",
        designation="Centre Administrator",
        hashed_password=hash_password(data.password),
        is_active=True,
        is_approved=True,
        email_verified=True,
        email_verified_at=now,
    )
    db.add(u)
    db.flush()
    db.add(AuditLog(actor_id=a.id,action="admin_create",entity="user",entity_id=u.id,detail=email))
    db.commit()
    db.refresh(u)
    return user_out(u)
@router.delete("/users/{uid}")
def delete_user(uid:int,db:Session=Depends(get_db),a:User=Depends(roles("Admin"))):
    user=db.get(User, uid)
    if not user: raise HTTPException(404,"User not found")
    if user.role == "Admin":
        raise HTTPException(403, "Administrator accounts cannot be deleted")

    application_ids = [
        application_id
        for (application_id,) in db.query(ProgrammeApplication.id).filter_by(user_id=uid).all()
    ]
    if application_ids:
        db.query(ApplicationTimeline).filter(
            ApplicationTimeline.application_pk.in_(application_ids)
        ).delete(synchronize_session=False)
        db.query(ProgrammeApplication).filter(
            ProgrammeApplication.id.in_(application_ids)
        ).delete(synchronize_session=False)
    db.query(ProgrammeApplication).filter(
        ProgrammeApplication.reviewed_by == uid
    ).update({ProgrammeApplication.reviewed_by: None}, synchronize_session=False)

    gpu_request_ids = [
        request_id
        for (request_id,) in db.query(GPURequest.id).filter_by(user_id=uid).all()
    ]
    db.query(GPUHistory).filter(GPUHistory.actor_id == uid).update(
        {GPUHistory.actor_id: None}, synchronize_session=False
    )
    if gpu_request_ids:
        db.query(GPUHistory).filter(
            GPUHistory.request_id.in_(gpu_request_ids)
        ).delete(synchronize_session=False)
        db.query(GPURequest).filter(
            GPURequest.id.in_(gpu_request_ids)
        ).delete(synchronize_session=False)

    db.query(Project).filter(Project.owner_id == uid).delete(synchronize_session=False)
    db.query(ActivityRegistration).filter(
        ActivityRegistration.user_id == uid
    ).delete(synchronize_session=False)
    db.query(Notification).filter(Notification.user_id == uid).delete(synchronize_session=False)
    db.query(MediaItem).filter(MediaItem.uploaded_by == uid).update(
        {MediaItem.uploaded_by: None}, synchronize_session=False
    )
    db.query(AuditLog).filter(
        AuditLog.actor_id == uid
    ).delete(synchronize_session=False)
    db.query(AuditLog).filter(
        AuditLog.entity == "user", AuditLog.entity_id == uid
    ).delete(synchronize_session=False)

    db.add(AuditLog(
        actor_id=a.id,
        action="user_delete",
        entity="user",
        entity_id=uid,
        detail=f"Deleted user account #{uid}",
    ))
    db.delete(user)
    db.commit()
    return {"message":"User and associated account data deleted"}

@router.post("/projects")
def create_project(data:ProjectIn,db:Session=Depends(get_db),u:User=Depends(approved_member)):
    p=Project(**data.model_dump(),owner_id=u.id); db.add(p); db.commit(); db.refresh(p); return project_out(p)
@router.get("/projects")
def projects(status:str="",search:str="",db:Session=Depends(get_db),u:User=Depends(current_user)):
    q=db.query(Project)
    if u.role in ("Student","Research Scholar"): q=q.filter(Project.owner_id==u.id)
    if u.role=="Faculty": q=q.filter((Project.owner_id==u.id)|(Project.faculty_guide==u.full_name))
    if status: q=q.filter(Project.status==status)
    if search: q=q.filter(Project.title.ilike(f"%{search}%"))
    return [project_out(p) for p in q.order_by(Project.created_at.desc()).all()]
@router.patch("/projects/{pid}/review")
def review_project(pid:int,status:str,remarks:str="",db:Session=Depends(get_db),u:User=Depends(roles("Admin","Faculty"))):
    if status not in ["Submitted","Under Review","Approved","In Progress","Completed","Rejected"]: raise HTTPException(400,"Invalid project status")
    p=db.query(Project).get(pid)
    if not p: raise HTTPException(404,"Project not found")
    if u.role=="Faculty" and p.faculty_guide!=u.full_name and p.owner_id!=u.id: raise HTTPException(403,"Not assigned to this project")
    p.status=status;p.review_remarks=remarks;notify(db,p.owner_id,"Project update",f'{p.title}: {status}. {remarks}')
    db.commit();return project_out(p)

@router.post("/activities")
def create_activity(data:ActivityIn,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    a=Activity(**data.model_dump());db.add(a);db.commit();db.refresh(a);return activity_out(a)
@router.get("/activities")
def activities(db:Session=Depends(get_db),u:User=Depends(current_user)):
    out=[]
    for a in db.query(Activity).order_by(Activity.id.desc()).all():
        c=db.query(ActivityRegistration).filter_by(activity_id=a.id).count()
        reg=db.query(ActivityRegistration).filter_by(activity_id=a.id,user_id=u.id).first() is not None
        out.append(activity_out(a,c,reg))
    return out
@router.post("/activities/{aid}/register")
def register_activity(aid:int,db:Session=Depends(get_db),u:User=Depends(approved_member)):
    a=db.query(Activity).get(aid)
    if not a or a.status!="Published": raise HTTPException(404,"Published activity not found")
    if db.query(ActivityRegistration).filter_by(activity_id=aid,user_id=u.id).first(): raise HTTPException(409,"Already registered")
    count=db.query(ActivityRegistration).filter_by(activity_id=aid).count()
    if a.max_participants and count>=a.max_participants: raise HTTPException(409,"Activity is full")
    db.add(ActivityRegistration(activity_id=aid,user_id=u.id));notify(db,u.id,"Activity registration confirmed",a.title);db.commit();return {"message":"Registered successfully"}
@router.get("/activities/{aid}/participants")
def participants(aid:int,db:Session=Depends(get_db),u:User=Depends(roles("Admin","Faculty"))):
    rows=db.query(User).join(ActivityRegistration,ActivityRegistration.user_id==User.id).filter(ActivityRegistration.activity_id==aid).all()
    return [user_out(x) for x in rows]

@router.post("/gpu-requests")
def gpu_create(data:GPUIn,db:Session=Depends(get_db),u:User=Depends(approved_member)):
    g=GPURequest(**data.model_dump(),user_id=u.id);db.add(g);db.flush()
    db.add(GPUHistory(request_id=g.id,status="Pending",remarks="Request submitted",actor_id=u.id));db.commit();db.refresh(g);return gpu_out(g)
def gpu_out(g): return {"id":g.id,"project_name":g.project_name,"purpose":g.purpose,"gpu_requirement":g.gpu_requirement,"workload":g.workload,"duration":g.duration,"faculty_guide":g.faculty_guide,"remarks":g.remarks,"status":g.status,"admin_remarks":g.admin_remarks,"user_id":g.user_id,"created_at":g.created_at}
@router.get("/gpu-requests")
def gpu_list(db:Session=Depends(get_db),u:User=Depends(current_user)):
    q=db.query(GPURequest)
    if u.role!="Admin": q=q.filter(GPURequest.user_id==u.id)
    return [gpu_out(x) for x in q.order_by(GPURequest.id.desc()).all()]
@router.patch("/gpu-requests/{gid}/review")
def gpu_review(gid:int,status:str,remarks:str="",db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    if status not in ["Under Review","Approved","Rejected","Completed"]: raise HTTPException(400,"Invalid GPU request status")
    g=db.query(GPURequest).get(gid)
    if not g: raise HTTPException(404,"GPU request not found")
    g.status=status;g.admin_remarks=remarks;db.add(GPUHistory(request_id=gid,status=status,remarks=remarks,actor_id=u.id));notify(db,g.user_id,"GPU request update",f"{g.project_name}: {status}. {remarks}");db.commit();return gpu_out(g)
@router.get("/gpu-requests/{gid}/history")
def gpu_history(gid:int,db:Session=Depends(get_db),u:User=Depends(current_user)):
    g=db.query(GPURequest).get(gid)
    if not g or (u.role!="Admin" and g.user_id!=u.id): raise HTTPException(404,"Request not found")
    return [{"status":h.status,"remarks":h.remarks,"created_at":h.created_at} for h in db.query(GPUHistory).filter_by(request_id=gid).order_by(GPUHistory.id).all()]

@router.post("/announcements")
def announcement_create(data:AnnouncementIn,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    x=Announcement(**data.model_dump());db.add(x);db.commit();db.refresh(x)
    users=db.query(User).filter(User.is_active==True).all()
    for user in users:
        if x.target_role=="All" or x.target_role==user.role: notify(db,user.id,"New announcement",x.title)
    db.commit();return {"id":x.id,"title":x.title}
@router.get("/announcements")
def announcements(db:Session=Depends(get_db),u:User=Depends(current_user)):
    q=db.query(Announcement).filter(Announcement.is_published==True)
    if u.role!="Admin": q=q.filter((Announcement.target_role=="All")|(Announcement.target_role==u.role))
    return [{"id":x.id,"title":x.title,"body":x.body,"target_role":x.target_role,"created_at":x.created_at} for x in q.order_by(Announcement.id.desc()).all()]
@router.get("/notifications")
def notifications(db:Session=Depends(get_db),u:User=Depends(current_user)):
    return [{"id":n.id,"title":n.title,"message":n.message,"is_read":n.is_read,"created_at":n.created_at} for n in db.query(Notification).filter_by(user_id=u.id).order_by(Notification.id.desc()).limit(100).all()]
@router.patch("/notifications/{nid}/read")
def notification_read(nid:int,db:Session=Depends(get_db),u:User=Depends(current_user)):
    n=db.query(Notification).filter_by(id=nid,user_id=u.id).first()
    if not n: raise HTTPException(404,"Notification not found")
    n.is_read=True;db.commit();return {"message":"Marked read"}

@router.get("/dashboard")
def dashboard(db:Session=Depends(get_db),u:User=Depends(current_user)):
    if u.role!="Admin":
        app_rec = db.query(ProgrammeApplication).filter_by(user_id=u.id).first()
        return {
            "my_projects":db.query(Project).filter_by(owner_id=u.id).count(),
            "my_gpu_requests":db.query(GPURequest).filter_by(user_id=u.id).count(),
            "activities":db.query(Activity).filter_by(status="Published").count(),
            "registered_activities":db.query(ActivityRegistration).filter_by(user_id=u.id).count(),
            "unread_notifications":db.query(Notification).filter_by(user_id=u.id,is_read=False).count(),
            "videos_count":db.query(MediaItem).filter_by(media_type="video",is_published=True).count(),
            "application":app_out(app_rec) if app_rec else None,
        }
    users=db.query(User).count()
    roles_count={r:db.query(User).filter_by(role=r).count() for r in ["Student","Faculty","Research Scholar"]}
    app_statuses={s:db.query(ProgrammeApplication).filter_by(status=s).count() for s in ALLOWED_APPLICATION_STATUSES}
    statuses={s:db.query(Project).filter_by(status=s).count() for s in ["Submitted","Under Review","Approved","In Progress","Completed","Rejected"]}
    gpu={s:db.query(GPURequest).filter_by(status=s).count() for s in ["Pending","Under Review","Approved","Rejected","Completed"]}
    depts=db.query(User.department,func.count(User.id)).group_by(User.department).all()
    months=db.query(func.date_format(User.created_at,"%Y-%m"),func.count(User.id)).group_by(func.date_format(User.created_at,"%Y-%m")).all() if "mysql" in str(db.bind.url) else []
    return {"total_users":users,"roles":roles_count,"total_applications":db.query(ProgrammeApplication).count(),"application_status":app_statuses,"pending_applications":app_statuses["Received by Admin"]+app_statuses["Under Review"]+app_statuses["On Process"],"total_projects":db.query(Project).count(),"project_status":statuses,"total_activities":db.query(Activity).count(),"activity_registrations":db.query(ActivityRegistration).count(),"total_gpu_requests":db.query(GPURequest).count(),"gpu_status":gpu,"total_media":db.query(MediaItem).count(),"departments":[{"name":x or "Unspecified","count":c} for x,c in depts],"monthly_registrations":[{"month":m,"count":c} for m,c in months],"recent_users":[user_out(x) for x in db.query(User).order_by(User.id.desc()).limit(5)],"recent_projects":[project_out(x) for x in db.query(Project).order_by(Project.id.desc()).limit(5)]}


# --- Media & Video Studio ---
@router.get("/media")
def list_media(db:Session=Depends(get_db), u:User=Depends(current_user)):
    q = db.query(MediaItem)
    if u.role != "Admin":
        q = q.filter(MediaItem.is_published == True)
    return [media_out(m) for m in q.order_by(MediaItem.id.desc()).all()]

def _media_upload_type(filename: str):
    ext = Path(filename).suffix.lower()
    if ext in VIDEO_EXTS:
        return ext, "video", mimetypes.types_map.get(ext, "video/mp4")
    if ext in IMAGE_EXTS:
        return ext, "image", mimetypes.types_map.get(ext, "image/jpeg")
    raise HTTPException(400, "Unsupported format. Upload MP4/WebM/MOV videos or JPG/PNG/WebP images.")

@router.post("/media/upload/sign")
def sign_media_upload(data:MediaUploadSignIn, u:User=Depends(roles("Admin"))):
    ext, media_type, default_mime = _media_upload_type(data.filename)
    if not supabase_storage.is_configured():
        if os.environ.get("VERCEL"):
            raise HTTPException(503, "Persistent media storage is not configured. Set up the Supabase Storage bucket and backend credentials.")
        return {"storage_mode":"local"}

    object_key = f"media/{uuid.uuid4().hex}{ext}"
    try:
        upload_url = supabase_storage.create_signed_upload_url(object_key)
    except supabase_storage.SupabaseStorageError as exc:
        raise HTTPException(502, "Could not prepare the Supabase Storage upload.") from exc
    return {
        "storage_mode":"supabase",
        "storage_key":object_key,
        "upload_url":upload_url,
        "media_type":media_type,
        "mime_type":data.content_type or default_mime,
    }

@router.post("/media/upload")
def upload_media(
    file: UploadFile = File(...),
    title: str = Form(...),
    description: str = Form(""),
    category: str = Form("Centre Showcase"),
    is_published: bool = Form(True),
    db: Session = Depends(get_db),
    u: User = Depends(roles("Admin")),
):
    if os.environ.get("VERCEL"):
        raise HTTPException(503, "Production uploads must use the persistent Supabase Storage upload flow.")
    ext, media_type, default_mime = _media_upload_type(file.filename or "")

    upload_dir = get_upload_dir()
    safe_name = f"{uuid.uuid4().hex}{ext}"
    dest = (upload_dir / safe_name).resolve()
    total = 0
    try:
        with open(dest, "wb") as out:
            while True:
                chunk = file.file.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(413, "File exceeds 150 MB upload limit")
                out.write(chunk)
    except HTTPException:
        if dest.exists(): dest.unlink()
        raise
    except Exception as exc:
        if dest.exists(): dest.unlink()
        raise HTTPException(500, f"Could not save uploaded file: {exc}")

    mime = file.content_type or default_mime
    item = MediaItem(
        title=title.strip()[:180] or Path(file.filename or "Media").stem,
        description=description.strip(),
        media_type=media_type,
        source_kind="upload",
        category=category.strip() or "Centre Showcase",
        file_name=safe_name,
        mime_type=mime,
        file_size=total,
        is_published=is_published,
        uploaded_by=u.id,
    )
    db.add(item); db.flush()
    db.add(AuditLog(actor_id=u.id,action="media_upload",entity="media",entity_id=item.id,detail=f"{media_type}: {item.title}"))
    db.commit(); db.refresh(item)
    return media_out(item)

@router.post("/media/upload/complete")
def complete_media_upload(
    data:MediaUploadCompleteIn,
    db:Session=Depends(get_db),
    u:User=Depends(roles("Admin")),
):
    if not supabase_storage.is_configured():
        raise HTTPException(503, "Persistent media storage is not configured.")
    ext = Path(data.storage_key).suffix.lower()
    _, media_type, default_mime = _media_upload_type(f"upload{ext}")
    if not re.fullmatch(rf"media/[0-9a-f]{{32}}{re.escape(ext)}", data.storage_key):
        raise HTTPException(400, "Invalid media storage key.")
    try:
        supabase_storage.verify_object(data.storage_key, data.size)
        public_url = supabase_storage.public_object_url(data.storage_key)
    except supabase_storage.SupabaseStorageError as exc:
        raise HTTPException(502, "Could not verify the uploaded file in Supabase Storage.") from exc

    item = MediaItem(
        title=data.title.strip()[:180],
        description=(data.description or "").strip(),
        media_type=media_type,
        source_kind="upload",
        category=data.category.strip() or "Centre Video",
        file_name=data.storage_key,
        mime_type=default_mime,
        file_size=data.size,
        external_url=public_url,
        is_published=data.is_published,
        uploaded_by=u.id,
    )
    db.add(item); db.flush()
    db.add(AuditLog(actor_id=u.id,action="media_upload",entity="media",entity_id=item.id,detail=f"{media_type}: {item.title}"))
    db.commit(); db.refresh(item)
    return media_out(item)

@router.post("/media/link")
def add_media_link(data:MediaExternalIn, db:Session=Depends(get_db), u:User=Depends(roles("Admin"))):
    if data.media_type not in ("video","image"):
        raise HTTPException(400, "media_type must be video or image")
    url = data.external_url.strip()
    if not (url.startswith("https://") or url.startswith("http://") or url.startswith("/media/")):
        raise HTTPException(400, "Provide a valid http(s):// or /media/ URL")
    item = MediaItem(
        title=data.title.strip(),
        description=(data.description or "").strip(),
        media_type=data.media_type,
        source_kind="external",
        category=data.category.strip() or "Centre Showcase",
        external_url=url,
        is_published=data.is_published,
        uploaded_by=u.id,
    )
    db.add(item); db.flush()
    db.add(AuditLog(actor_id=u.id,action="media_link",entity="media",entity_id=item.id,detail=item.title))
    db.commit(); db.refresh(item)
    return media_out(item)

@router.patch("/media/{mid}")
def update_media(mid:int, data:MediaUpdateIn, db:Session=Depends(get_db), u:User=Depends(roles("Admin"))):
    item = db.query(MediaItem).get(mid)
    if not item: raise HTTPException(404, "Media item not found")
    for k,v in data.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.commit(); db.refresh(item)
    return media_out(item)

@router.delete("/media/{mid}")
def delete_media(mid:int, db:Session=Depends(get_db), u:User=Depends(roles("Admin"))):
    item = db.query(MediaItem).get(mid)
    if not item: raise HTTPException(404, "Media item not found")
    if item.source_kind == "upload" and item.file_name:
        if item.external_url and item.file_name.startswith("media/"):
            try:
                supabase_storage.delete_object(item.file_name)
            except supabase_storage.SupabaseStorageError as exc:
                raise HTTPException(502, "Could not delete the file from Supabase Storage.") from exc
        else:
            upload_dir = get_upload_dir()
            target = (upload_dir / item.file_name).resolve()
            if target.is_relative_to(upload_dir) and target.exists():
                target.unlink()
    db.add(AuditLog(actor_id=u.id,action="media_delete",entity="media",entity_id=mid,detail=item.title))
    db.delete(item); db.commit()
    return {"message":"Media deleted"}

@router.get("/media/{mid}/stream")
def stream_media(mid:int, request:Request, db:Session=Depends(get_db)):
    item = db.query(MediaItem).get(mid)
    if not item or item.source_kind != "upload" or not item.file_name:
        raise HTTPException(404, "Media not found")
    if not item.is_published:
        auth = request.headers.get("authorization", "")
        allowed = False
        if auth.lower().startswith("bearer "):
            try:
                uid = int(jwt.decode(auth[7:].strip(), settings.SECRET_KEY, algorithms=["HS256"])["sub"])
                u = db.query(User).get(uid)
                allowed = bool(u and u.role == "Admin" and u.is_active)
            except Exception:
                allowed = False
        if not allowed:
            raise HTTPException(404, "Media not found")

    if item.external_url and item.file_name.startswith("media/"):
        return RedirectResponse(item.external_url)

    upload_dir = get_upload_dir()
    path = (upload_dir / item.file_name).resolve()
    if not path.is_relative_to(upload_dir) or not path.exists():
        raise HTTPException(404, "Media file missing on disk")

    file_size = path.stat().st_size
    mime = item.mime_type or mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    range_header = request.headers.get("range")
    if range_header:
        m = re.match(r"bytes=(\d+)-(\d*)", range_header)
        if not m:
            raise HTTPException(416, "Invalid byte range")
        start = int(m.group(1))
        end = int(m.group(2)) if m.group(2) else min(start + 1024 * 1024 * 2 - 1, file_size - 1)
        end = min(end, file_size - 1)
        if start >= file_size or start > end:
            raise HTTPException(416, "Requested range not satisfiable")
        chunk_len = end - start + 1
        def iter_range():
            with open(path, "rb") as f:
                f.seek(start)
                remaining = chunk_len
                while remaining > 0:
                    data = f.read(min(65536, remaining))
                    if not data: break
                    remaining -= len(data)
                    yield data
        headers = {
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(chunk_len),
        }
        return StreamingResponse(iter_range(), status_code=206, media_type=mime, headers=headers)

    def iter_full():
        with open(path, "rb") as f:
            while True:
                data = f.read(65536)
                if not data: break
                yield data
    return StreamingResponse(iter_full(), media_type=mime, headers={"Accept-Ranges":"bytes","Content-Length":str(file_size)})

@router.get("/reports/{kind}")
def report(kind:str,format:str="xlsx",db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    mapping={"users":(User,["id","full_name","institutional_id","email","department","role"]),"projects":(Project,["id","title","domain","status","owner_id"]),"gpu-requests":(GPURequest,["id","project_name","gpu_requirement","status","user_id"]),"activities":(Activity,["id","title","category","activity_date","status"])}
    if kind not in mapping: raise HTTPException(404,"Unknown report")
    model,fields=mapping[kind];rows=db.query(model).all()
    values=[[getattr(x,f) for f in fields] for x in rows]
    if format=="pdf":
        from reportlab.lib.pagesizes import A4,landscape
        from reportlab.platypus import SimpleDocTemplate,Table,Paragraph
        from reportlab.lib.styles import getSampleStyleSheet
        buf=BytesIO();doc=SimpleDocTemplate(buf,pagesize=landscape(A4));doc.build([Paragraph(f"{kind.title()} Report",getSampleStyleSheet()["Title"]),Table([fields]+[[str(v or "") for v in row] for row in values])]);buf.seek(0)
        return StreamingResponse(buf,media_type="application/pdf",headers={"Content-Disposition":f'attachment; filename="{kind}.pdf"'})
    from openpyxl import Workbook
    wb=Workbook();ws=wb.active;ws.title=kind[:31];ws.append(fields)
    for row in values: ws.append([str(v or "") for v in row])
    buf=BytesIO();wb.save(buf);buf.seek(0)
    return StreamingResponse(buf,media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",headers={"Content-Disposition":f'attachment; filename="{kind}.xlsx"'})


@router.patch("/activities/{aid}")
def activity_update(aid:int,data:ActivityIn,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    a=db.query(Activity).get(aid)
    if not a: raise HTTPException(404,"Activity not found")
    for k,v in data.model_dump().items(): setattr(a,k,v)
    db.commit();db.refresh(a);return activity_out(a,db.query(ActivityRegistration).filter_by(activity_id=aid).count())
@router.patch("/activities/{aid}/cancel")
def activity_cancel(aid:int,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    a=db.query(Activity).get(aid)
    if not a: raise HTTPException(404,"Activity not found")
    a.status="Cancelled";db.commit();return {"message":"Activity cancelled"}
@router.patch("/announcements/{aid}")
def announcement_update(aid:int,data:AnnouncementIn,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    a=db.query(Announcement).get(aid)
    if not a: raise HTTPException(404,"Announcement not found")
    for k,v in data.model_dump().items(): setattr(a,k,v)
    db.commit();return {"message":"Announcement updated"}
@router.delete("/announcements/{aid}")
def announcement_delete(aid:int,db:Session=Depends(get_db),u:User=Depends(roles("Admin"))):
    a=db.get(Announcement,aid)
    if not a: raise HTTPException(404,"Announcement not found")
    db.delete(a);db.commit();return {"message":"Announcement deleted"}

