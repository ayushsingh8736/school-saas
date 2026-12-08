# Architecture (Phase 1)

## 1. Overview
```
 React + Tailwind (PWA)  --HTTPS/JSON-->  Express API  --Prisma-->  PostgreSQL
   Router, Axios, Recharts                  /api/v1/...                (shared schema,
   Lucide icons                             JWT + RBAC + entitlements   schoolId on every
                                            Razorpay, SMTP, S3, PDF     tenant table)
```
One deployment serves many schools. Each school is a **tenant**; its data is separated by `schoolId`.

## 2. Stack
| Layer | Choice | Notes |
|---|---|---|
| Frontend | React 18, Vite, Tailwind, React Router, Axios, Recharts, lucide-react | Reuses the existing `attendance-frontend` (layout, routing, auth, tables). Responsive PWA for Android |
| Backend | Node 20+, Express, Zod validation, Pino logging | ES modules, layered: route -> controller -> service -> repository |
| Database | PostgreSQL 16 + Prisma | Migrations via `prisma migrate` |
| Auth | JWT access (15 min) + rotating refresh token, bcryptjs (cost 12) | Refresh tokens stored hashed |
| Payments | Razorpay orders + server-side signature check + webhook | Webhook verified on the raw body, idempotent |
| Files / PDF / Excel / QR / Email | S3-compatible storage, pdfkit, exceljs, qrcode, nodemailer | Added in the phase that needs them |
| Tests | `node:test` (domain), Jest + Supertest (API), Vitest + RTL (UI), Playwright (E2E) | Test DB in Docker |

## 3. Folder structure
```
school-saas/
  docker-compose.yml  .env.example  docs/
  backend/
    prisma/            schema.prisma, migrations/, seed.js
    src/
      domain/          catalog.js (roles/plans/permissions), entitlements.js   <- pure logic, tested
      config/  middleware/  (auth, tenant, rbac, entitlement, rateLimit, error)
      lib/             prisma client, jwt, mailer, pdf, excel, razorpay
      modules/         auth, platform (schools, plans, addons, finance), school (academic, people),
                       attendance, exams, finance, parent, extras (library, transport, ...)
    tests/             domain/, api/, e2e/
  frontend/            (from attendance-frontend + Tailwind; Phase 3-4)
```

## 4. Multi-tenancy (tenant isolation)
1. **Shared database, shared schema.** Every school-owned table has `schoolId` (NOT NULL, indexed, FK).
2. `schoolId` comes **only from the verified JWT**, never from the request body, query or URL.
3. A Prisma client extension adds `where: { schoolId }` to every read/update/delete and sets `schoolId` on every create for tenant models. Code that forgets the filter still cannot leak data.
4. Defence in depth: PostgreSQL Row Level Security on the core tables (`SET LOCAL app.school_id` per request). Added after Phase 3 tests pass.
5. Child records are checked against the same school (e.g. a section's class must belong to the same `schoolId`).
6. **Platform Admin has no student, attendance, marks or fee access** (enforced in `catalog.js`, tested). It sees only school profiles, usage counts, user account lists and platform billing.
7. A dedicated test suite logs in as School A and tries to read, change and delete School B data. It must fail every time (Phase 12).

## 5. Authentication and credentials
- Login with **Login ID** (e.g. `GVS01-STU-0001`) or email + password. Login IDs are globally unique: `<SCHOOLCODE>-<ROLE>-<NNNN>`, numbers from a per-school sequence updated inside a transaction.
- Accounts created by an admin get a random temporary password (16+ chars), `mustChangePassword = true`, expiry (72 h).
- Refresh-token rotation with reuse detection (a reused old token revokes the whole token family). Login history, failed-attempt lockout, rate limiting on login / reset endpoints.
- Passwords are never stored in plain text, never logged, and never returned in JSON. Delivery: email (see decision D1).
- Permission check: `requirePermission('student:create')`. Feature check: `requireFeature('examination')`.

## 6. Subscriptions and entitlements
Effective features = plan features + active add-ons. A request to a paid module passes only if:
school is `ACTIVE`, subscription is `ACTIVE`/`TRIAL`/in `GRACE` (3 days), and the feature is unlocked.
Otherwise the API returns `403` with `reason` and `upgrade: true`; the UI shows an **Upgrade** card, not a dead page.
Plan limits (students / teachers) are checked on create. Implemented and tested in `src/domain/entitlements.js`.

## 7. Two separate money systems
| | Platform finance | School finance |
|---|---|---|
| Who pays whom | School -> platform owner (subscription, add-ons) | Parent/student -> school (fees) |
| Tables | Invoice, Payment (Razorpay), Refund | FeeStructure, StudentFee, FeePayment, Expense |
| Gateway | Razorpay account of the platform owner | Cash + recorded online payments (per-school gateway later) |
| Visible to | Platform Admin, School Admin (own invoices) | School Admin, Accountant, parents (own) |

## 8. API conventions
- Base path `/api/v1`. JSON only. Zod validates every body/query.
- List endpoints: `?page=1&limit=20&q=search&status=ACTIVE&sort=createdAt:desc` -> `{ data, meta: { page, limit, total, totalPages } }`.
- Errors: `{ error: { code, message, details? } }` with correct HTTP codes (400, 401, 403, 404, 409, 422, 429, 500).
- Deletes: **archive (soft delete)** for people/records with history; hard delete only when there are no dependants. Deleting a school requires: status INACTIVE, typed confirmation, no unpaid invoices, and is soft-archived.
- OpenAPI documentation is kept in `docs/openapi.yaml` and served at `/api/docs`.

## 9. Reuse of existing work
| Existing | Decision |
|---|---|
| `attendance-frontend` (React) | Reuse structure and components; roles expanded 6 -> 9; CSS -> Tailwind; demo data -> API |
| `attendance_system_db` (MySQL) | Legacy. Replaced by the PostgreSQL/Prisma schema (Phase 2). Kept untouched |
| `AttendanceSystem` (Android, Java) | Legacy/optional. Android users get the responsive PWA (installable). A native wrapper can come later |

## 10. Decisions I need from you (defaults are used if you do not answer)
- **D1 Credential delivery.** Your spec says "send credentials" and also "never expose passwords in API responses". Default: temporary password is sent by **email only**; if a user has no email, the admin can download a one-time **credential slip PDF** (password inside the PDF only, never in JSON, never logged), valid until first login.
- **D2 Expired school.** Default: School Admin can still log in but only sees Billing/Renewal; all other users are blocked.
- **D3 Plan content.** Default plans/features are in `catalog.js` (e.g. Announcements in Basic, ID cards and Events in Standard, Homework/Assignments/Study materials/Helpdesk in Premium). Editable by Platform Admin later.
- **D4 Pricing.** Not fixed in code. Platform Admin enters prices in the UI.
- **D5 Pagination default** 20 per page, max 100.
