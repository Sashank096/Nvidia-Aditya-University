import os, tempfile
from pathlib import Path
db_file = Path(tempfile.gettempdir()) / "nvidia_coe_smoke.db"
if db_file.exists():
    db_file.unlink()
os.environ.update(DATABASE_URL=f"sqlite:///{db_file.as_posix()}", SECRET_KEY="t"*40)

from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User
from app.security import hash_password

c = TestClient(app)

def test_student_admin_and_media_flows():
    with SessionLocal() as db:
        if not db.query(User).filter_by(email="admin@x.com").first():
            db.add(User(full_name="Admin", institutional_id="ADMIN", email="admin@x.com", phone="9999999999", department="NVIDIA CoE", role="Admin", hashed_password=hash_password("Passw0rd-long")))
            db.commit()

    # Public showcase should work without auth and contain seeded images/video
    pub = c.get("/api/public/showcase")
    assert pub.status_code == 200
    assert len(pub.json()["media"]) >= 5

    # Student self-registration works, Admin self-registration is blocked
    assert c.post("/api/auth/register", json={"full_name":"Bad","institutional_id":"ADM2","email":"bad@aditya.ac.in","phone":"9876543210","department":"CSE","role":"Admin","password":"Passw0rd-long"}).status_code == 403
    reg = c.post("/api/auth/register", json={"full_name":"Student User","institutional_id":"25B11AI001","email":"student@adityauniversity.in","phone":"9876543210","department":"AI & ML","role":"Student","academic_year":"2nd Year","password":"Passw0rd-long"})
    assert reg.status_code == 200
    st_tok = reg.json()["access_token"]
    st_hdr = {"Authorization": f"Bearer {st_tok}"}

    # Student can access student endpoints & submit GPU request, but NOT admin-only endpoints
    assert c.get("/api/dashboard", headers=st_hdr).status_code == 200
    assert c.get("/api/registrations", headers=st_hdr).status_code == 403
    assert c.post("/api/gpu-requests", headers=st_hdr, json={"project_name":"LLM Vision","purpose":"Training","gpu_requirement":"2x B200","workload":"PyTorch"}).status_code == 200

    # Admin login & CSV import + Media upload & streaming
    adm_login = c.post("/api/auth/login", json={"email":"admin@x.com","password":"Passw0rd-long"})
    assert adm_login.status_code == 200
    adm_hdr = {"Authorization": "Bearer " + adm_login.json()["access_token"]}
    assert c.get("/api/registrations").status_code == 401

    csv = b"Name,Email,Roll No,Category\nA,a@x.com,1,student\nB,a@x.com,2,student\n,bad,3,faculty\n"
    send = lambda commit: c.post("/api/registrations/import", headers=adm_hdr, files={"file":("r.csv", csv)}, data={"commit": commit}).json()
    assert send("false")["valid"] == 1 and not c.get("/api/registrations", headers=adm_hdr).json()["records"]
    r = send("true")
    assert (r["valid"], r["duplicates"], r["invalid"]) == (1, 1, 1)

    # Admin uploads a small MP4 blob & streams it with Range support
    up = c.post("/api/media/upload", headers=adm_hdr, files={"file":("demo.mp4", b"0000ftypmp420000", "video/mp4")}, data={"title":"Campus Reel","description":"Test","category":"Centre Video","is_published":"true"})
    assert up.status_code == 200
    mid = up.json()["id"]
    stream = c.get(f"/api/media/{mid}/stream", headers={"Range": "bytes=0-3"})
    assert stream.status_code == 206 and stream.content == b"0000"
    assert c.delete(f"/api/media/{mid}", headers=adm_hdr).status_code == 200

