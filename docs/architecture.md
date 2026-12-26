# Architecture and operational notes

React/Vite communicates with FastAPI using JSON REST APIs and a bearer JWT.
FastAPI validates payloads with Pydantic, applies role guards, and persists through
SQLAlchemy. MySQL 8 is the intended database. The schema includes unique email and
institutional ID constraints, foreign keys, activity-registration uniqueness, and
timestamps. Dashboard metrics are queried from persisted records.

## Roles
- Student: own profile, projects, activity registrations, GPU requests.
- Faculty: profile, projects assigned by guide name, project review, activities.
- Research Scholar: profile, projects, GPU requests, activities.
- Admin: user governance, all project/GPU reviews, activities, announcements, reports.

## Security / deployment
Set a unique 32+ character secret; enforce HTTPS; restrict CORS; configure DB least
privilege; back up database and uploads; rotate credentials; use SMTP and verified
institutional email if approval/reset delivery is introduced. Demo accounts are for
local demonstrations only.

## DGX B200
No hardware monitoring or allocation is represented as live. Integration requires
authorized NVIDIA infrastructure APIs/Slurm or cluster gateway documentation,
service identity, network route, resource policy, telemetry schema, and audit approval.
