import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from io import BytesIO
import qrcode
from .config import settings
from .database import ensure_schema, SessionLocal
from .models import MediaItem
from .routers.api import router, get_upload_dir
if len(settings.SECRET_KEY)<32 or "change" in settings.SECRET_KEY.lower(): raise RuntimeError("Set a random SECRET_KEY (32+ characters) in .env")
from .routers.registrations import router as reg
ensure_schema()
get_upload_dir()

def _seed_initial_media():
    defaults = [
        MediaItem(title="NVIDIA DGX B200 — Exploded 8x Blackwell Architecture", description="Eight NVIDIA Blackwell B200 GPUs engineered as the foundation for Aditya University's AI Centre of Excellence.", media_type="image", source_kind="external", category="DGX B200 Hardware", external_url="/media/dgx-exploded.jpg", is_published=True),
        MediaItem(title="NVIDIA DGX B200 — System Chassis", description="10U rack-mount Blackwell supercomputer delivering 1,440 GB HBM3e GPU memory and 144 PFLOPS FP4 inference.", media_type="image", source_kind="external", category="DGX B200 Hardware", external_url="/media/dgx-angled.jpg", is_published=True),
        MediaItem(title="DGX B200 Front View — Fan Modules & NVMe Bays", description="Front service view showing redundant thermal modules and 8x 3.84 TB NVMe U.2 high-speed storage bays.", media_type="image", source_kind="external", category="DGX B200 Hardware", external_url="/media/dgx-bays.jpg", is_published=True),
        MediaItem(title="DGX B200 Rear I/O — 8x ConnectX-7 & 6x 3.3 kW PSUs", description="Up to 400 Gb/s InfiniBand/Ethernet networking, BMC management, and 5+1 redundant power architecture.", media_type="image", source_kind="external", category="DGX B200 Hardware", external_url="/media/dgx-rear.jpg", is_published=True),
        MediaItem(title="NVIDIA DGX Chassis — Gold Bezel View", description="Signature NVIDIA DGX chassis installed for campus AI & HPC research.", media_type="image", source_kind="external", category="DGX B200 Hardware", external_url="/media/dgx-gold.jpg", is_published=True),
        MediaItem(title="AI & Deep Learning Lab Session — Aditya University", description="Hands-on NVIDIA Deep Learning & GPU computing workshop for Aditya University students.", media_type="image", source_kind="external", category="Campus Lab", external_url="/media/lab-lecture.png", is_published=True),
        MediaItem(title="Faculty & Research Team Collaboration", description="Aditya University faculty mentors collaborating on accelerated computing research.", media_type="image", source_kind="external", category="Campus Lab", external_url="/media/lab-team.png", is_published=True),
        MediaItem(title="NVIDIA DGX B200 — The Foundation for Your AI Centre of Excellence", description="Official overview of the 8-GPU NVIDIA Blackwell DGX B200 architecture.", media_type="video", source_kind="external", category="Centre Video", external_url="https://www.youtube.com/watch?v=y3RMZnkRl2A", is_published=True),
    ]
    with SessionLocal() as db:
        if db.query(MediaItem).count() == 0:
            db.add_all(defaults)
            db.commit()
        else:
            for item in db.query(MediaItem).filter(MediaItem.media_type == "video").all():
                item.title = "NVIDIA DGX B200 — The Foundation for Your AI Centre of Excellence"
                item.description = "Official overview of the 8-GPU NVIDIA Blackwell DGX B200 architecture."
                item.category = "Centre Video"
                item.source_kind = "external"
                item.external_url = "https://www.youtube.com/watch?v=y3RMZnkRl2A"
            db.commit()

_seed_initial_media()
if os.environ.get("VERCEL"):
    from .seed import seed_local_accounts
    seed_local_accounts()

app=FastAPI(title="NVIDIA Centre of Excellence Management API",version="1.0.0")
app.add_middleware(CORSMiddleware,allow_origins=[x.strip() for x in settings.CORS_ORIGINS.split(",")],allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
app.include_router(router,prefix="/api")
app.include_router(reg,prefix="/api/registrations")
@app.get("/health")
def health(): return {"status":"ok","service":"nvidia-coe-api"}
@app.get("/api/auth/registration-qr")
def registration_qr():
    img=qrcode.make(settings.PUBLIC_REGISTRATION_URL);buf=BytesIO();img.save(buf,format="PNG");buf.seek(0)
    return StreamingResponse(buf,media_type="image/png")

