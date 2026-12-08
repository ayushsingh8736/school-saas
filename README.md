# Smart Attendance & School Management SaaS

Multi-tenant platform: the owner sells subscriptions to schools/colleges; each school gets an isolated environment.

- Stack: React + Tailwind, Node/Express, PostgreSQL + Prisma, JWT + RBAC, Razorpay.
- Status: **Phase 2 complete** (PostgreSQL/Prisma schema, initial migration, idempotent seed, Docker dev services).
- Read first: `docs/ARCHITECTURE.md`, then `docs/IMPLEMENTATION_PLAN.md`.

## Local setup (Windows / PowerShell)

```powershell
# 1. Environment files (placeholders only; fill in passwords and secrets locally)
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
# Edit .env and backend\.env so POSTGRES_PASSWORD and DATABASE_URL stay consistent.

# 2. Start PostgreSQL 16 + Mailpit (requires Docker Desktop)
docker compose up -d

# 3. Database + tests
cd backend
npm install
npm run prisma:generate
npm run migrate:dev      # creates/applies migrations in development
npm run db:seed          # idempotent: roles, permissions, plans, add-ons, platform admin
npm run test:domain
```

Mailpit UI: http://localhost:8025

## Run what exists today

```powershell
cd backend
npm run test:domain        # 17 domain tests
```

`src/domain/catalog.js` remains the single source of truth for roles, features, plans, add-ons and permissions. The database seed reads from it.

---

## Run the full stack locally (implemented vertical slice)

This repository now also contains a runnable **Express API** (`backend/src/app.js`) and a
**React + Vite + Tailwind frontend** (`frontend/`). The slice covers: JWT login/refresh/logout,
forced password change, Platform Admin provisions a school, and the School Admin manages
departments, classes, teachers and students — all persisted in PostgreSQL via Prisma.

### Prerequisites
- Node.js 20+ (tested on v22)
- No Docker and no admin rights required: a portable **PostgreSQL 16.16** server is vendored in
  `.tools/pg16/` and stores its data in `.pgdata/` (both gitignored).

### 1. Start PostgreSQL
```powershell
powershell -ExecutionPolicy Bypass -File scripts\pg-start.ps1
```
Stop it later with `scripts\pg-stop.ps1`.

### 2. Backend (port 4000)
```powershell
cd backend
npm install
npm run prisma:generate
npm run migrate:deploy      # applies the existing migration (first run only creates data)
npm run db:seed             # idempotent: roles, permissions, plans, add-ons, platform admin
npm run dev                 # http://localhost:4000  (health: /api/v1/health)
```

### 3. Frontend (port 5173)
```powershell
cd frontend
npm install
Copy-Item .env.example .env   # VITE_API_URL=http://localhost:4000/api/v1
npm run dev                   # http://localhost:5173
```

### Or start everything at once
```powershell
powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
```
Logs land in `backend/.logs/` and `frontend/.logs/`.

### Bootstrap platform admin
The seed reads `PLATFORM_ADMIN_EMAIL` / `PLATFORM_ADMIN_PASSWORD`. On the very first seed, if
`PLATFORM_ADMIN_PASSWORD` is empty it prints a one-time password to the console. The account is
forced to change that password on first login. Update `.env`, then re-run `npm run db:seed`
(only new accounts are created; existing data is never deleted).

### API surface implemented
| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/auth/login` | public |
| POST | `/api/v1/auth/refresh` | public (rotating refresh token, reuse detection) |
| POST | `/api/v1/auth/logout` | public |
| GET | `/api/v1/auth/me` | authenticated |
| POST | `/api/v1/auth/change-password` | authenticated |
| GET/POST | `/api/v1/platform/schools` | PLATFORM_ADMIN |
| GET | `/api/v1/school/overview` | school-scoped roles |
| GET/POST | `/api/v1/school/departments` | `department:read/create` |
| GET/POST | `/api/v1/school/classes` | `class:read/create` |
| GET/POST | `/api/v1/school/teachers` | `teacher:read/create` |
| GET/POST | `/api/v1/school/students` | `student:read/create` |

Security notes: passwords are bcrypt-hashed; refresh tokens are stored hashed with rotation;
tenant scope (`schoolId`) always comes from the verified access token, never the request body;
CORS is restricted to `FRONTEND_URL`.
