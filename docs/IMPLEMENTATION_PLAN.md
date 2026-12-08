# Implementation plan

Rule: a phase is "done" only when its tests pass. Each phase ends with a report (files created/modified,
features, APIs, DB changes, tests, remaining issues). **I stop and wait for your confirmation after every phase.**

Legend: **[here]** = I can run it in my environment. **[your PC]** = needs npm / PostgreSQL / Docker, written by me, executed by you
(I have no npm registry or database access here). I will always label results honestly: "verified" vs "written, not yet run".

| # | Phase | Main deliverables | Tests / exit criteria |
|---|---|---|---|
| 1 | Architecture | This plan, roles/plans/permissions catalog, entitlement logic, docker-compose | 17 domain tests [here] - **done** |
| 2 | Database | `schema.prisma` (all models in spec + RefreshToken, LoginHistory, StudentGuardian, IdSequence...), first migration, seed (roles, permissions, plans, add-ons, Platform Admin) | Schema validates [your PC: `prisma validate`, `migrate dev`]; seed idempotent |
| 3 | Auth + RBAC | Login, refresh rotation, logout, change/forgot/reset password, force change on first login, rate limit, tenant Prisma extension, `requirePermission`, `requireFeature`; frontend copied + Tailwind + login | Jest/Supertest: auth, RBAC, tenant isolation |
| 4 | Platform Admin | School CRUD + search/filter/pagination, auto School ID + School Admin account + temp credentials + email, status actions, plans, add-ons, analytics from DB | API tests + UI |
| 5 | School Admin | Sessions, departments (+ Department Admin account), classes, sections, subjects, allocations, students, teachers (+ accounts) | CRUD + validation + isolation tests |
| 6 | Portals | Department / Teacher / Student / Parent dashboards, profile management, photo upload | RBAC scope tests |
| 7 | Attendance | Manual, QR (signed, time-limited), history, corrections with audit trail, analytics, PDF/Excel | Duplicate, permission, QR expiry tests |
| 8 | Exams + results | Exams, datesheets, marks, review -> approve -> publish, report cards PDF | Workflow + permission tests |
| 9 | Finance + subscriptions | Razorpay orders/verify/webhook, invoices PDF, add-on purchase, school finance modules, expenses, reports | Signature/webhook tests with test secret |
| 10 | Extra modules | Leave, library, transport, hostel, homework, assignments, materials, helpdesk, events, ID cards, notifications | Entitlement gating tests |
| 11 | Integration | Every screen on real APIs; loading/empty/error states; dark mode; PWA | E2E (Playwright) |
| 12 | Full testing | The 15 scenarios from your spec, tenant-isolation suite, bug fixing | All green |
| 13 | Deployment | Dockerfiles, compose, env docs, backups, HTTPS notes | Clean install on a fresh machine |

## Suggested path to something sellable fast
Phases 2 -> 3 -> 4 -> 5 give the complete chain: **platform owner creates a school -> school admin logs in -> creates departments, teachers, students -> all of them can log in.**
Then attendance (7), exams (8), finance (9).

## Scope notes (be aware)
- This is months of normal team work. Quality comes from small verified steps, not one huge dump.
- Razorpay live payments, real email delivery and cloud storage need **your** accounts/keys; I build against test mode and Mailpit.
- Biometric attendance, SMS and AI analytics depend on third-party hardware/services; they are built as clean integration points (Phase 10), not faked.
