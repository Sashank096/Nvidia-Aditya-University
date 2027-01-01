import os, tempfile, uuid
from io import BytesIO
from pathlib import Path

from openpyxl import Workbook

db_file = Path(tempfile.gettempdir()) / "nvidia_coe_smoke.db"
if db_file.exists():
    db_file.unlink()
os.environ.update(
    DATABASE_URL=f"sqlite:///{db_file.as_posix()}",
    SECRET_KEY="t" * 40,
    APP_ENV="development",
    REGISTRATION_APPROVAL_REQUIRED="true",
    SMTP_USER="",
    SMTP_PASSWORD="",
    VERIFY_OUTLOOK_MX="false",
)

from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import (
    Activity,
    ActivityRegistration,
    Announcement,
    ApplicationTimeline,
    AuditLog,
    GPUHistory,
    GPURequest,
    MediaItem,
    Notification,
    ProgrammeApplication,
    Project,
    User,
)
from app.routers.registrations import ImportLog, Registrant
from app.security import hash_password

c = TestClient(app)


def test_public_showcase_tracks_student_and_faculty_roles():
    before_response = c.get("/api/public/showcase")
    assert before_response.status_code == 200
    before = before_response.json()["stats"]
    assert before["total_users"] == 546
    assert before["total_students"] == 342
    assert before["total_faculty"] == 204
    assert before["student_cohorts"] == [205, 96, 41]
    suffix = uuid.uuid4().hex
    password_hash = hash_password("Passw0rd-long")
    test_emails = [
        f"count-{suffix}-{index}@adityauniversity.in"
        for index in range(6)
    ]
    accounts = [
        ("Student", True, True),
        ("Research Scholar", True, True),
        ("Faculty", True, True),
        ("Admin", True, True),
        ("Student", False, True),
        ("Faculty", True, False),
    ]

    try:
        with SessionLocal() as db:
            for index, (role, active, approved) in enumerate(accounts):
                db.add(
                    User(
                        full_name=f"Showcase Count {index}",
                        institutional_id=f"count-{suffix}-{index}",
                        email=test_emails[index],
                        phone="9876543210",
                        department="AI & ML",
                        role=role,
                        hashed_password=password_hash,
                        is_active=active,
                        is_approved=approved,
                    )
                )
            db.commit()
        after_response = c.get("/api/public/showcase")
        assert after_response.status_code == 200
        after = after_response.json()["stats"]
        assert after["total_students"] == 342
        assert after["total_faculty"] == 204
        assert after["total_users"] == 546
    finally:
        with SessionLocal() as db:
            db.query(User).filter(User.email.in_(test_emails)).delete(synchronize_session=False)
            db.commit()


def test_xlsx_registration_import_preview_does_not_commit():
    suffix = uuid.uuid4().hex
    admin_email = f"xlsx-admin-{suffix}@x.com"
    sample_email = f"xlsx-student-{suffix}@example.com"
    admin_password = "Passw0rd-long"
    with SessionLocal() as db:
        db.add(
            User(
                full_name="XLSX Import Test Admin",
                institutional_id=f"XLSX-ADMIN-{suffix}",
                email=admin_email,
                phone="9999999999",
                department="NVIDIA CoE",
                role="Admin",
                hashed_password=hash_password(admin_password),
                is_active=True,
                is_approved=True,
                email_verified=True,
            )
        )
        db.commit()

    workbook = Workbook()
    sheet = workbook.active
    sheet.append(["Name", "Email", "Roll No", "Category", "Department"])
    sheet.append(
        ["Sample Student", sample_email, f"STU-{suffix[:8]}", "Student", "Computer Science"]
    )
    content = BytesIO()
    workbook.save(content)

    login = c.post("/api/auth/login", json={"email": admin_email, "password": admin_password})
    assert login.status_code == 200
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    response = c.post(
        "/api/registrations/import",
        headers=headers,
        files={
            "file": (
                "sample-registrations.xlsx",
                content.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
        data={"commit": "false"},
    )

    assert response.status_code == 200
    result = response.json()
    assert (result["valid"], result["duplicates"], result["invalid"]) == (1, 0, 0)
    assert result["preview"][0]["email"] == sample_email
    assert result["committed"] is False
    with SessionLocal() as db:
        assert db.query(Registrant).filter_by(email=sample_email).first() is None
        db.query(User).filter_by(email=admin_email).delete(synchronize_session=False)
        db.commit()


def test_admin_can_clear_one_registration_category_without_erasing_history():
    suffix = uuid.uuid4().hex
    admin_email = f"registrant-admin-{suffix}@x.com"
    import_filename = f"test-{suffix}.xlsx"
    password = "Passw0rd-long"
    with SessionLocal() as db:
        db.add(
            User(
                full_name="Registrant Delete Test Admin",
                institutional_id=f"REG-ADMIN-{suffix}",
                email=admin_email,
                phone="9999999999",
                department="NVIDIA CoE",
                role="Admin",
                hashed_password=hash_password(password),
                is_active=True,
                is_approved=True,
                email_verified=True,
            )
        )
        db.add_all(
            [
                Registrant(category="Student", email=f"student-{suffix}@x.com", full_name="Test Student"),
                Registrant(category="Faculty", email=f"faculty-{suffix}@x.com", full_name="Test Faculty"),
                ImportLog(filename=import_filename, imported=2, duplicates=0, invalid=0, errors="[]"),
            ]
        )
        db.commit()

    assert c.delete("/api/registrations/category/Student").status_code == 401
    login = c.post("/api/auth/login", json={"email": admin_email, "password": password})
    assert login.status_code == 200
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    deleted = c.delete("/api/registrations/category/Student", headers=headers)

    assert deleted.status_code == 200
    assert deleted.json() == {"category": "Student", "deleted": 1}
    with SessionLocal() as db:
        assert db.query(Registrant).filter_by(email=f"student-{suffix}@x.com").first() is None
        assert db.query(Registrant).filter_by(email=f"faculty-{suffix}@x.com").first() is not None
        assert db.query(ImportLog).filter_by(filename=import_filename).count() == 1
        db.query(Registrant).filter(Registrant.email.in_([f"faculty-{suffix}@x.com"])).delete(synchronize_session=False)
        db.query(ImportLog).filter_by(filename=import_filename).delete(synchronize_session=False)
        db.query(User).filter_by(email=admin_email).delete(synchronize_session=False)
        db.commit()


def test_admin_can_delete_announcement_and_public_showcase_stops_listing_it():
    suffix = uuid.uuid4().hex
    admin_email = f"announcement-admin-{suffix}@x.com"
    password = "Passw0rd-long"
    title = f"Announcement Delete {suffix}"
    with SessionLocal() as db:
        admin = User(
            full_name="Announcement Delete Test Admin",
            institutional_id=f"ANN-ADMIN-{suffix}",
            email=admin_email,
            phone="9999999999",
            department="NVIDIA CoE",
            role="Admin",
            hashed_password=hash_password(password),
            is_active=True,
            is_approved=True,
            email_verified=True,
        )
        announcement = Announcement(
            title=title,
            body="Test announcement",
            target_role="All",
            is_published=True,
        )
        db.add_all([admin, announcement])
        db.commit()
        announcement_id = announcement.id

    assert c.delete(f"/api/announcements/{announcement_id}").status_code == 401
    login = c.post("/api/auth/login", json={"email": admin_email, "password": password})
    assert login.status_code == 200
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    deleted = c.delete(f"/api/announcements/{announcement_id}", headers=headers)

    assert deleted.status_code == 200
    with SessionLocal() as db:
        assert db.get(Announcement, announcement_id) is None
        db.query(User).filter_by(email=admin_email).delete(synchronize_session=False)
        db.commit()
    public_announcements = c.get("/api/public/showcase").json()["announcements"]
    assert all(item["id"] != announcement_id for item in public_announcements)


def test_admin_can_create_admin_with_strong_password_and_unauthorized_call_is_blocked():
    suffix = uuid.uuid4().hex
    creator_email = f"admin-creator-{suffix}@x.com"
    new_admin_email = f"new-admin-{suffix}@x.com"
    password = "Passw0rd-long"
    with SessionLocal() as db:
        db.add(
            User(
                full_name="Admin Creator Test",
                institutional_id=f"CREATE-ADMIN-{suffix}",
                email=creator_email,
                phone="9999999999",
                department="NVIDIA CoE",
                role="Admin",
                hashed_password=hash_password(password),
                is_active=True,
                is_approved=True,
                email_verified=True,
            )
        )
        db.commit()

    payload = {
        "full_name": "New Admin Test",
        "email": new_admin_email,
        "phone": "9876543210",
        "password": "StrongAdmin@123",
    }
    assert c.post("/api/users/admin", json=payload).status_code == 401
    login = c.post("/api/auth/login", json={"email": creator_email, "password": password})
    assert login.status_code == 200
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    weak_password = {**payload, "password": "weakpass123!"}
    assert c.post("/api/users/admin", json=weak_password, headers=headers).status_code == 400
    created = c.post("/api/users/admin", json=payload, headers=headers)

    assert created.status_code == 201
    result = created.json()
    assert result["role"] == "Admin"
    assert result["email"] == new_admin_email
    assert result["institutional_id"].startswith("ADMIN-")
    assert "hashed_password" not in result
    assert c.post("/api/users/admin", json=payload, headers=headers).status_code == 409
    new_login = c.post(
        "/api/auth/login",
        json={"email": new_admin_email, "password": payload["password"]},
    )
    assert new_login.status_code == 200
    with SessionLocal() as db:
        creator = db.query(User).filter_by(email=creator_email).first()
        created_admin = db.query(User).filter_by(email=new_admin_email).first()
        assert db.query(AuditLog).filter_by(
            actor_id=creator.id,
            action="admin_create",
            entity_id=created_admin.id,
        ).count() == 1
        db.query(AuditLog).filter_by(actor_id=creator.id).delete(synchronize_session=False)
        db.query(User).filter(User.id.in_([creator.id, created_admin.id])).delete(
            synchronize_session=False
        )
        db.commit()


def test_outlook_in_otp_application_approval_and_media_flows():
    with SessionLocal() as db:
        if not db.query(User).filter_by(email="admin@x.com").first():
            db.add(
                User(
                    full_name="Admin",
                    institutional_id="ADMIN",
                    email="admin@x.com",
                    phone="9999999999",
                    department="NVIDIA CoE",
                    role="Admin",
                    hashed_password=hash_password("Passw0rd-long"),
                    is_active=True,
                    is_approved=True,
                    email_verified=True,
                )
            )
            db.commit()

    # Public showcase should work without auth and contain seeded images/video
    pub = c.get("/api/public/showcase")
    assert pub.status_code == 200
    assert len(pub.json()["media"]) >= 5

    # Admin self-registration is blocked
    assert (
        c.post(
            "/api/auth/register",
            json={
                "full_name": "Bad",
                "institutional_id": "ADM2",
                "email": "bad@adityauniversity.in",
                "phone": "9876543210",
                "department": "CSE",
                "role": "Admin",
                "password": "Passw0rd-long",
            },
        ).status_code
        == 403
    )

    # Gmail and non-.in Outlook domains are blocked
    for blocked in ("student@gmail.com", "student@outlook.com", "student@aditya.ac.in"):
        resp = c.post(
            "/api/auth/register",
            json={
                "full_name": "Blocked User",
                "institutional_id": "25B11AI999",
                "email": blocked,
                "phone": "9876543210",
                "department": "AI & ML",
                "role": "Student",
                "academic_year": "2nd Year",
                "password": "Passw0rd-long",
            },
        )
        assert resp.status_code == 400, f"Expected 400 for {blocked}, got {resp.status_code}"

    # Valid Outlook .in university registration sends 6-digit OTP
    reg = c.post(
        "/api/auth/register",
        json={
            "full_name": "Sashank Student",
            "institutional_id": "25B11AIA75",
            "email": "25b11aia75@adityauniversity.in",
            "phone": "9876543210",
            "department": "AI & ML",
            "role": "Student",
            "academic_year": "2nd Year",
            "programme_track": "NVIDIA CoE DGX B200 Programme",
            "password": "Passw0rd-long",
        },
    )
    assert reg.status_code == 200
    assert reg.json()["verification_required"] is True

    # Pull 6-digit code from local dev outbox
    outbox = c.get("/api/dev/outbox").json()
    otp_msg = next(m for m in outbox if m["kind"] == "verification_otp" and m["to"] == "25b11aia75@adityauniversity.in")
    otp_code = otp_msg["meta"]["otp_code"]
    assert len(otp_code) == 6 and otp_code.isdigit()

    # Wrong OTP fails
    assert (
        c.post(
            "/api/auth/verify-email",
            json={"email": "25b11aia75@adityauniversity.in", "code": "000000" if otp_code != "000000" else "111111"},
        ).status_code
        == 400
    )

    # Valid 6-digit OTP creates APP-ID and sends Email #1
    ver = c.post(
        "/api/auth/verify-email",
        json={"email": "25b11aia75@adityauniversity.in", "code": otp_code},
    )
    assert ver.status_code == 200
    ver_data = ver.json()
    st_tok = ver_data["access_token"]
    st_hdr = {"Authorization": f"Bearer {st_tok}"}
    app_id = ver_data["application"]["application_id"]
    assert app_id.startswith("APP-")
    assert ver_data["application"]["status"] == "Received by Admin"

    # Confirmation email #1 with APP-ID was sent
    outbox = c.get("/api/dev/outbox").json()
    sub_mail = next(m for m in outbox if m["kind"] == "application_submitted" and m["to"] == "25b11aia75@adityauniversity.in")
    assert app_id in sub_mail["text"]

    # Public tracking shows meaningful 4-step tracking
    trk = c.get(f"/api/public/application-status?ref={app_id}")
    assert trk.status_code == 200
    assert len(trk.json()["steps"]) == 4
    assert trk.json()["steps"][1]["state"] == "active"

    # Before Admin approval: applicant can check /applications/me and /dashboard, but NOT admin endpoints or GPU request creation
    assert c.get("/api/applications/me", headers=st_hdr).status_code == 200
    assert c.get("/api/dashboard", headers=st_hdr).status_code == 200
    assert c.get("/api/registrations", headers=st_hdr).status_code == 403
    assert (
        c.post(
            "/api/gpu-requests",
            headers=st_hdr,
            json={"project_name": "LLM Vision", "purpose": "Training", "gpu_requirement": "2x B200", "workload": "PyTorch"},
        ).status_code
        == 403
    )

    # Admin logs in, sees application, marks On Process, then Approves manually
    adm_login = c.post("/api/auth/login", json={"email": "admin@x.com", "password": "Passw0rd-long"})
    assert adm_login.status_code == 200
    adm_hdr = {"Authorization": "Bearer " + adm_login.json()["access_token"]}

    apps_list = c.get("/api/applications", headers=adm_hdr).json()
    assert any(a["application_id"] == app_id for a in apps_list)

    proc = c.patch(
        f"/api/applications/{app_id}/review",
        headers=adm_hdr,
        json={"status": "On Process", "remarks": "Verifying department & roll number."},
    )
    assert proc.status_code == 200
    assert proc.json()["status"] == "On Process"

    appr = c.patch(
        f"/api/applications/{app_id}/review",
        headers=adm_hdr,
        json={"status": "Approved", "remarks": "Welcome to NVIDIA CoE 2026 cohort."},
    )
    assert appr.status_code == 200
    assert appr.json()["status"] == "Approved"

    # Official proof email #2 was sent
    outbox = c.get("/api/dev/outbox").json()
    appr_mail = next(m for m in outbox if m["kind"] == "application_approved" and m["to"] == "25b11aia75@adityauniversity.in")
    assert "OFFICIAL PROOF OF PROGRAMME REGISTRATION" in appr_mail["text"]

    # Now approved student can submit GPU request
    assert (
        c.post(
            "/api/gpu-requests",
            headers=st_hdr,
            json={"project_name": "LLM Vision", "purpose": "Training", "gpu_requirement": "2x B200", "workload": "PyTorch"},
        ).status_code
        == 200
    )

    # Admin CSV import & Media upload + streaming
    assert c.get("/api/registrations").status_code == 401
    csv = b"Name,Email,Roll No,Category\nA,a@x.com,1,student\nB,a@x.com,2,student\n,bad,3,faculty\n"
    send = lambda commit: c.post(
        "/api/registrations/import",
        headers=adm_hdr,
        files={"file": ("r.csv", csv)},
        data={"commit": commit},
    ).json()
    assert send("false")["valid"] == 1 and not c.get("/api/registrations", headers=adm_hdr).json()["records"]
    r = send("true")
    assert (r["valid"], r["duplicates"], r["invalid"]) == (1, 1, 1)

    up = c.post(
        "/api/media/upload",
        headers=adm_hdr,
        files={"file": ("demo.mp4", b"0000ftypmp420000", "video/mp4")},
        data={"title": "Campus Reel", "description": "Test", "category": "Centre Video", "is_published": "true"},
    )
    assert up.status_code == 200
    mid = up.json()["id"]
    stream = c.get(f"/api/media/{mid}/stream", headers={"Range": "bytes=0-3"})
    assert stream.status_code == 206 and stream.content == b"0000"
    assert c.delete(f"/api/media/{mid}", headers=adm_hdr).status_code == 200

    # Admin accounts are protected from deletion.
    adm_users = [u for u in c.get("/api/users", headers=adm_hdr).json() if u["role"] == "Admin"]
    assert len(adm_users) == 1
    assert c.delete(f"/api/users/{adm_users[0]['id']}", headers=adm_hdr).status_code == 403
    assert c.patch(f"/api/users/{adm_users[0]['id']}/status?active=false", headers=adm_hdr).status_code == 404

    # Signed-in user (and Admin) password change + login verification
    assert (
        c.post(
            "/api/auth/change-password",
            headers=st_hdr,
            json={"current_password": "Wrong@Password1", "new_password": "NewPass@2026"},
        ).status_code
        == 400
    )
    chg = c.post(
        "/api/auth/change-password",
        headers=st_hdr,
        json={"current_password": "Passw0rd-long", "new_password": "NewPass@2026"},
    )
    assert chg.status_code == 200
    assert c.post("/api/auth/login", json={"email": "25b11aia75@adityauniversity.in", "password": "Passw0rd-long"}).status_code == 401
    assert c.post("/api/auth/login", json={"email": "25b11aia75@adityauniversity.in", "password": "NewPass@2026"}).status_code == 200

    # Forgot / Reset Password via 6-digit OTP
    fg = c.post("/api/auth/forgot-password", json={"email": "admin@x.com"})
    assert fg.status_code == 200
    outbox = c.get("/api/dev/outbox").json()
    reset_mail = next(m for m in outbox if m["kind"] == "password_reset_otp" and m["to"] == "admin@x.com")
    reset_code = reset_mail["meta"]["otp_code"]
    rs = c.post(
        "/api/auth/reset-password",
        json={"email": "admin@x.com", "code": reset_code, "new_password": "AdityaReset@123"},
    )
    assert rs.status_code == 200
    assert c.post("/api/auth/login", json={"email": "admin@x.com", "password": "AdityaReset@123"}).status_code == 200


def test_user_delete_removes_account_data_and_preserves_shared_media():
    suffix = uuid.uuid4().hex
    password = "Passw0rd-long"
    with SessionLocal() as db:
        admin = User(
            full_name="Delete Test Admin",
            institutional_id=f"delete-admin-{suffix}",
            email=f"delete-admin-{suffix}@x.com",
            phone="9999999999",
            department="NVIDIA CoE",
            role="Admin",
            hashed_password=hash_password(password),
            is_active=True,
            is_approved=True,
            email_verified=True,
        )
        target = User(
            full_name="Delete Test User",
            institutional_id=f"delete-user-{suffix}",
            email=f"delete-user-{suffix}@adityauniversity.in",
            phone="9999999998",
            department="AI & ML",
            role="Student",
            hashed_password=hash_password(password),
            is_active=True,
            is_approved=True,
            email_verified=True,
        )
        other_user = User(
            full_name="Other Test User",
            institutional_id=f"other-user-{suffix}",
            email=f"other-user-{suffix}@adityauniversity.in",
            phone="9999999997",
            department="AI & ML",
            role="Student",
            hashed_password=hash_password(password),
            is_active=True,
            is_approved=True,
            email_verified=True,
        )
        db.add_all([admin, target, other_user])
        db.flush()

        activity = Activity(title=f"Delete test activity {suffix}", status="Published")
        db.add(activity)
        db.flush()

        target_application = ProgrammeApplication(
            application_id=f"DELETE-{suffix}",
            user_id=target.id,
            full_name=target.full_name,
            institutional_id=target.institutional_id,
            email=target.email,
            phone=target.phone,
            department=target.department,
            role=target.role,
        )
        reviewed_application = ProgrammeApplication(
            application_id=f"REVIEW-{suffix}",
            user_id=other_user.id,
            full_name=other_user.full_name,
            institutional_id=other_user.institutional_id,
            email=other_user.email,
            phone=other_user.phone,
            department=other_user.department,
            role=other_user.role,
            reviewed_by=target.id,
        )
        db.add_all([target_application, reviewed_application])
        db.flush()

        project = Project(
            title=f"Delete test project {suffix}",
            problem_statement="Test",
            description="Test",
            domain="Test",
            owner_id=target.id,
        )
        target_request = GPURequest(
            project_name="Delete test project",
            purpose="Test",
            gpu_requirement="1x B200",
            workload="Test",
            user_id=target.id,
        )
        admin_request = GPURequest(
            project_name="Admin test project",
            purpose="Test",
            gpu_requirement="1x B200",
            workload="Test",
            user_id=admin.id,
        )
        db.add_all([project, target_request, admin_request])
        db.flush()

        db.add_all([
            ApplicationTimeline(
                application_pk=target_application.id,
                stage_key="SUBMITTED",
                stage_title="Submitted",
                description="Test",
                actor_email=target.email,
            ),
            ActivityRegistration(activity_id=activity.id, user_id=target.id),
            GPUHistory(request_id=target_request.id, status="Pending", actor_id=target.id),
            GPUHistory(request_id=admin_request.id, status="Under Review", actor_id=target.id),
            Notification(user_id=target.id, title="Test", message="Test"),
            AuditLog(actor_id=target.id, action="test", entity="test", entity_id=1, detail="Test"),
        ])
        shared_media = MediaItem(
            title=f"Shared media {suffix}",
            media_type="image",
            source_kind="external",
            external_url="https://example.com/shared.png",
            is_published=True,
            uploaded_by=target.id,
        )
        db.add(shared_media)
        db.commit()

        admin_id = admin.id
        target_id = target.id
        other_user_id = other_user.id
        target_application_id = target_application.id
        reviewed_application_id = reviewed_application.id
        target_request_id = target_request.id
        admin_request_id = admin_request.id
        shared_media_id = shared_media.id
        activity_id = activity.id

    admin_login = c.post(
        "/api/auth/login",
        json={"email": f"delete-admin-{suffix}@x.com", "password": password},
    )
    target_login = c.post(
        "/api/auth/login",
        json={"email": f"delete-user-{suffix}@adityauniversity.in", "password": password},
    )
    assert admin_login.status_code == 200
    assert target_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    target_headers = {"Authorization": f"Bearer {target_login.json()['access_token']}"}

    assert c.delete(f"/api/users/{target_id}", headers=target_headers).status_code == 403
    deleted = c.delete(f"/api/users/{target_id}", headers=admin_headers)
    assert deleted.status_code == 200
    assert c.delete(f"/api/users/{target_id}", headers=admin_headers).status_code == 404
    assert c.get("/api/auth/me", headers=target_headers).status_code == 401

    with SessionLocal() as db:
        assert db.query(User).filter_by(id=target_id).first() is None
        assert db.query(ProgrammeApplication).filter_by(id=target_application_id).first() is None
        assert db.query(ApplicationTimeline).filter_by(application_pk=target_application_id).count() == 0
        assert db.query(ProgrammeApplication).filter_by(id=reviewed_application_id).first().reviewed_by is None
        assert db.query(Project).filter_by(owner_id=target_id).count() == 0
        assert db.query(ActivityRegistration).filter_by(user_id=target_id).count() == 0
        assert db.query(GPURequest).filter_by(user_id=target_id).count() == 0
        assert db.query(GPUHistory).filter_by(request_id=target_request_id).count() == 0
        assert db.query(GPUHistory).filter_by(request_id=admin_request_id).first().actor_id is None
        assert db.query(Notification).filter_by(user_id=target_id).count() == 0
        assert db.query(AuditLog).filter_by(actor_id=target_id).count() == 0
        assert db.query(MediaItem).filter_by(id=shared_media_id).first().uploaded_by is None

        db.query(MediaItem).filter_by(id=shared_media_id).delete(synchronize_session=False)
        db.query(GPUHistory).filter_by(request_id=admin_request_id).delete(synchronize_session=False)
        db.query(GPURequest).filter_by(id=admin_request_id).delete(synchronize_session=False)
        db.query(ProgrammeApplication).filter_by(id=reviewed_application_id).delete(synchronize_session=False)
        db.query(Activity).filter_by(id=activity_id).delete(synchronize_session=False)
        db.query(AuditLog).filter_by(actor_id=admin_id).delete(synchronize_session=False)
        db.query(User).filter(User.id.in_([admin_id, other_user_id])).delete(synchronize_session=False)
        db.commit()
