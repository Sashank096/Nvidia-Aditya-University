import os, tempfile, uuid
from pathlib import Path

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
from app.models import User
from app.security import hash_password

c = TestClient(app)


def test_public_showcase_tracks_student_and_faculty_roles():
    before_response = c.get("/api/public/showcase")
    assert before_response.status_code == 200
    before = before_response.json()["stats"]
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
        assert after["total_students"] == before["total_students"] + 2
        assert after["total_faculty"] == before["total_faculty"] + 1
        assert after["total_users"] == before["total_users"] + 3
    finally:
        with SessionLocal() as db:
            db.query(User).filter(User.email.in_(test_emails)).delete(synchronize_session=False)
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

    # Fixed Admin cannot be modified/deactivated via /users/{uid}/status
    adm_users = [u for u in c.get("/api/users", headers=adm_hdr).json() if u["role"] == "Admin"]
    assert len(adm_users) == 1
    assert c.patch(f"/api/users/{adm_users[0]['id']}/status?active=false", headers=adm_hdr).status_code == 403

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
