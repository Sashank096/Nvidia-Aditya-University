from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base

class User(Base):
    __tablename__="users"
    id=Column(Integer, primary_key=True)
    full_name=Column(String(140), nullable=False)
    institutional_id=Column(String(60), unique=True, nullable=False, index=True)
    email=Column(String(180), unique=True, nullable=False, index=True)
    phone=Column(String(20), nullable=False)
    department=Column(String(100), nullable=False, index=True)
    role=Column(String(30), nullable=False, index=True)
    academic_year=Column(String(30)); designation=Column(String(100))
    programme_track=Column(String(160), default="NVIDIA CoE DGX B200 Programme")
    area_of_interest=Column(Text); technical_skills=Column(Text)
    hashed_password=Column(String(255), nullable=False)
    is_active=Column(Boolean, default=True); is_approved=Column(Boolean, default=True)
    email_verified=Column(Boolean, default=False)
    email_verified_at=Column(DateTime(timezone=True), nullable=True)
    verification_code_hash=Column(String(255), nullable=True)
    verification_code_expires_at=Column(DateTime(timezone=True), nullable=True)
    created_at=Column(DateTime(timezone=True), server_default=func.now())
    projects=relationship("Project", back_populates="owner")


class Project(Base):
    __tablename__="projects"
    id=Column(Integer, primary_key=True)
    title=Column(String(180), nullable=False); problem_statement=Column(Text, nullable=False)
    description=Column(Text, nullable=False); domain=Column(String(100), index=True)
    technologies=Column(Text); team_members=Column(Text); faculty_guide=Column(String(140))
    github_url=Column(String(500)); expected_completion=Column(String(30))
    status=Column(String(30), default="Submitted", index=True)
    review_remarks=Column(Text); owner_id=Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at=Column(DateTime(timezone=True), server_default=func.now())
    owner=relationship("User", back_populates="projects")

class Activity(Base):
    __tablename__="activities"
    id=Column(Integer, primary_key=True)
    title=Column(String(180), nullable=False); description=Column(Text)
    category=Column(String(80)); activity_date=Column(String(30)); activity_time=Column(String(30))
    venue=Column(String(180)); organizer=Column(String(140)); eligibility=Column(String(180))
    deadline=Column(String(30)); max_participants=Column(Integer)
    status=Column(String(20), default="Published")
    created_at=Column(DateTime(timezone=True), server_default=func.now())

class ActivityRegistration(Base):
    __tablename__="activity_registrations"
    __table_args__=(UniqueConstraint("activity_id","user_id", name="uq_activity_user"),)
    id=Column(Integer, primary_key=True)
    activity_id=Column(Integer, ForeignKey("activities.id"), nullable=False)
    user_id=Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at=Column(DateTime(timezone=True), server_default=func.now())

class GPURequest(Base):
    __tablename__="gpu_requests"
    id=Column(Integer, primary_key=True)
    project_name=Column(String(180), nullable=False); purpose=Column(Text, nullable=False)
    gpu_requirement=Column(String(180), nullable=False); workload=Column(Text, nullable=False)
    duration=Column(String(80)); faculty_guide=Column(String(140)); remarks=Column(Text)
    status=Column(String(30), default="Pending", index=True); admin_remarks=Column(Text)
    user_id=Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at=Column(DateTime(timezone=True), server_default=func.now())

class GPUHistory(Base):
    __tablename__="gpu_request_history"
    id=Column(Integer, primary_key=True); request_id=Column(Integer, ForeignKey("gpu_requests.id"))
    status=Column(String(30)); remarks=Column(Text); actor_id=Column(Integer, ForeignKey("users.id"))
    created_at=Column(DateTime(timezone=True), server_default=func.now())

class Announcement(Base):
    __tablename__="announcements"
    id=Column(Integer, primary_key=True); title=Column(String(180), nullable=False)
    body=Column(Text, nullable=False); target_role=Column(String(30), default="All")
    is_published=Column(Boolean, default=True); created_at=Column(DateTime(timezone=True), server_default=func.now())

class Notification(Base):
    __tablename__="notifications"
    id=Column(Integer, primary_key=True); user_id=Column(Integer, ForeignKey("users.id"), index=True)
    title=Column(String(180)); message=Column(Text); is_read=Column(Boolean, default=False)
    created_at=Column(DateTime(timezone=True), server_default=func.now())

class AuditLog(Base):
    __tablename__="audit_logs"
    id=Column(Integer, primary_key=True); actor_id=Column(Integer, ForeignKey("users.id"))
    action=Column(String(100)); entity=Column(String(80)); entity_id=Column(Integer)
    detail=Column(Text); created_at=Column(DateTime(timezone=True), server_default=func.now())

class MediaItem(Base):
    __tablename__="media_items"
    id=Column(Integer, primary_key=True)
    title=Column(String(180), nullable=False)
    description=Column(Text)
    media_type=Column(String(20), nullable=False, index=True)  # "video" or "image"
    source_kind=Column(String(20), nullable=False)  # "upload" or "external"
    category=Column(String(80), default="Centre Showcase")
    file_name=Column(String(255))
    mime_type=Column(String(100))
    file_size=Column(Integer)
    external_url=Column(String(500))
    is_published=Column(Boolean, default=True, index=True)
    uploaded_by=Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at=Column(DateTime(timezone=True), server_default=func.now())


class ProgrammeApplication(Base):
    __tablename__="programme_applications"
    id=Column(Integer, primary_key=True)
    application_id=Column(String(40), unique=True, nullable=False, index=True)
    user_id=Column(Integer, ForeignKey("users.id"), unique=True, nullable=False, index=True)
    full_name=Column(String(140), nullable=False)
    institutional_id=Column(String(60), nullable=False, index=True)
    email=Column(String(180), nullable=False, index=True)
    phone=Column(String(20), nullable=False)
    department=Column(String(100), nullable=False, index=True)
    role=Column(String(30), nullable=False, index=True)
    academic_year=Column(String(30))
    designation=Column(String(100))
    programme_track=Column(String(160), default="NVIDIA CoE DGX B200 Programme")
    area_of_interest=Column(Text)
    technical_skills=Column(Text)
    email_verified=Column(Boolean, default=True)
    status=Column(String(40), default="Received by Admin", index=True)
    admin_remarks=Column(Text)
    confirmation_email_sent=Column(Boolean, default=False)
    approval_email_sent=Column(Boolean, default=False)
    reviewed_by=Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at=Column(DateTime(timezone=True), nullable=True)
    created_at=Column(DateTime(timezone=True), server_default=func.now())
    updated_at=Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    timeline=relationship("ApplicationTimeline", back_populates="application", order_by="ApplicationTimeline.id")


class ApplicationTimeline(Base):
    __tablename__="application_timelines"
    id=Column(Integer, primary_key=True)
    application_pk=Column(Integer, ForeignKey("programme_applications.id"), nullable=False, index=True)
    stage_key=Column(String(40), nullable=False)
    stage_title=Column(String(160), nullable=False)
    description=Column(Text, nullable=False)
    actor_email=Column(String(180))
    created_at=Column(DateTime(timezone=True), server_default=func.now())
    application=relationship("ProgrammeApplication", back_populates="timeline")
