# NVIDIA Centre of Excellence·Aditya University

Full-stack portal for the **NVIDIA Centre of Excellence (DGX B200) at Aditya University**, built with React + Vite + TypeScript, FastAPI, SQLAlchemy, and persistent dark/light themes.

---
## Features
- **Public Institutional Showcase (`/`, `/track`)**:
  - Official **NVIDIA × Aditya University** co-branding with dark-first UI and light mode support
  - **NVIDIA DGX B200** multi-view hardware switcher, allocation breakdown, Aura (`aura.adityauniversity.in`) overview, and downloadable datasheets (`frontend/public/docs/`)
  - Research domain filter, project directory, workshop timeline, 2027 roadmap, department participation cohorts, meaningful 4-step application tracker (`APP-2026-0001`, Outlook `.in` email, `GPU-1`, `PRJ-1`), and interactive video/photo gallery
- **Student / Faculty Programme Entry (`/register`, `/login`, `/portal`)**:
  - Strict **institutional Outlook (`.in`)** enforcement (e.g., `25b11aia75@adityauniversity.in`; Gmail and consumer webmail blocked) with **6-digit verification code**
  - Automatic `APP-YYYY-NNNN` confirmation email upon verification, manual Admin approval workflow, and official **Proof of Programme Registration** email upon approval
- **Admin Command Console (`/login?mode=admin`, `/portal`)**:
  - **Programme Applications Queue**: Manually review verified Student & Faculty applications, mark **On Process**, or **Approve / Reject** with automatic email proof dispatch
  - **Media & Videos Studio**: Upload `.mp4` / `.webm` / `.mov` videos (up to 150 MB with HTTP byte-range streaming) and photos, or link external videos
  - Bulk CSV/XLSX registration import, permanent user account deletion, project & GPU request approvals, activity & announcement publishing, and Excel/PDF report exports
- **AWS Amplify Gen 2 Cloud Ready (`amplify/`, `amplify.yml`)**:
  - Configured for **AWS Amplify Free Tier** (`nvidia-aditya-university`) using Cognito (`preSignUp` + `customMessage` 6-digit OTP), AppSync + DynamoDB, Lambda + Outlook SMTP/SES, and S3 storage (see [`docs/AMPLIFY_DEPLOYMENT.md`](docs/AMPLIFY_DEPLOYMENT.md)).

---

## Requirements
- **Python** `3.10+`
- **Node.js** `20+` and `npm`
- **MySQL** `8.0+` *(optional — SQLite works immediately for local development)*

---

## Local Setup Guide (for Team Members)

### 1. Clone the repository
```powershell
git clone https://github.com/Sashank096/Nvidia-Aditya-University.git
cd Nvidia-Aditya-University
```

### 2. Configure Environment Files
Copy `.env.example` to `.env` in the repository root, and `frontend/.env.example` to `frontend/.env`:

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
Copy-Item frontend\.env.example frontend\.env
```

**macOS / Linux:**
```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

> **Important:** Open `.env` and set a random `SECRET_KEY` of **32+ characters** that does **not** contain the word `change`.
> You can generate one in PowerShell with:
> ```powershell
> python -c "import secrets; print(secrets.token_hex(32))"
> ```
> By default, `.env.example` uses local SQLite (`sqlite:///./nvidia_coe.db`) so no database server setup is required. To use **MySQL 8.0+**, switch `DATABASE_URL` in `.env` to:
> ```env
> DATABASE_URL=mysql+pymysql://nvidia_app:YourStrongPassword@localhost:3306/nvidia_coe
> ```

### 3. Start the Backend (Terminal 1)

**Windows PowerShell:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend API & Swagger docs will run at:
- API Health: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 4. Start the Frontend (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173/`** in your browser.

---

## Local Sign-In Accounts & Passwords

Running `python -m app.seed` automatically creates the following local development accounts in your database (safe to re-run; existing accounts are skipped):

| Role | Login Route | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `/login?mode=admin` | `admin@aditya.ac.in` | `Admin@NvidiaCoE2026` | Full console, upload videos/photos, approve GPU & project requests, import CSV/XLSX, export Excel/PDF reports |
| **Student** | `/login` | `student@adityauniversity.in` | `Student@NvidiaCoE2026` | Student dashboard, submit projects, request DGX B200 GPU access, register for workshops, watch Centre videos |
| **Faculty** | `/login` | `faculty@adityauniversity.in` | `Faculty@NvidiaCoE2026` | Faculty dashboard, review assigned student projects, submit GPU requests, workshop participants |

> **Self-Registration:** Team members and students can also register brand-new Student, Research Scholar, or Faculty accounts directly at `http://localhost:5173/register`.
>
> **Production Note:** Never use these local development passwords in production. Configure a unique `LOCAL_ADMIN_PASSWORD` in Vercel's Production environment before deployment; without it, the built-in production admin accounts are disabled instead of receiving a development password. For a clean production database, run `python -m app.seed --custom` to create a custom administrator password instead of seeding local test accounts.

---

## Uploading Centre Videos Locally (Admin)
1. Go to `http://localhost:5173/login?mode=admin` and sign in with `admin@aditya.ac.in` / `Admin@NvidiaCoE2026`.
2. Open **Media & Videos** in the left sidebar.
3. Upload `.mp4`, `.webm`, `.mov`, or `.m4v` files (up to 150 MB) or add an external video URL — published videos appear immediately on the public showcase (`07 / Life at the Centre`) and inside the Student Portal.

---

## Running Tests & Production Build

**Backend tests (`pytest`):**
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest tests/test_smoke.py -v
```

**Frontend type-check & production build:**
```powershell
cd frontend
npm run build
```

---

## Project Structure
```text
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app startup, CORS, initial media seeding
│   │   ├── config.py            # Environment settings loader (.env)
│   │   ├── database.py          # SQLAlchemy engine & session setup
│   │   ├── models.py            # Users, Projects, Activities, GPU Requests, MediaItem
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── security.py          # JWT & bcrypt password utilities
│   │   ├── seed.py              # Local dev account seeder & --custom admin CLI
│   │   └── routers/
│   │       ├── api.py           # Public showcase, auth, portal workflows, media streaming
│   │       └── registrations.py # Admin CSV/XLSX bulk registrant importer
│   ├── tests/test_smoke.py      # Automated API & media streaming tests
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── docs/                # NVIDIA DGX B200 datasheet & Aditya University overview PDFs
│   │   └── media/               # Official logos & DGX B200 / campus lab photography
│   └── src/
│       ├── components/          # BrandLogos.tsx, MediaPlayer.tsx
│       ├── data/                # showcaseDefaults.ts
│       ├── pages/               # LandingPage.tsx, AuthPages.tsx, PortalWorkspace.tsx
│       ├── services/            # Axios client with bearer token interceptor
│       ├── App.tsx              # Router & theme persistence
│       └── style.css            # Dark-first & light-mode theme design system
├── database/schema.sql          # MySQL 8 database creation script
└── docs/                        # Architecture & verification notes
```
