# AssetFlow

Enterprise Asset & Resource Management System — Odoo Hackathon build.

Next.js (App Router) + TypeScript + Prisma/PostgreSQL + NextAuth + Tailwind.

## What's scaffolded so far (Phase 1: Auth + Org foundation)

- Full Prisma schema covering the entire domain: departments, categories,
  employees, assets, allocations, transfers, bookings, maintenance, audits,
  notifications, activity log (`prisma/schema.prisma`)
- NextAuth credentials auth (email/password), JWT sessions carrying
  `role` + `departmentId` (`lib/auth.ts`)
- Signup endpoint that **always** creates an `EMPLOYEE` — no role field
  accepted from the client (`app/api/auth/signup/route.ts`). Role promotion
  only happens via Admin > Org Setup > Employee Directory (Phase 1b, not yet
  built).
- Centralized role-based route guard in `middleware.ts` — add new protected
  sections to `ROUTE_ROLES` there rather than checking roles per-page.
- Dashboard shell: role-aware sidebar, top bar, and a real KPI page wired to
  live Prisma queries (`app/(dashboard)/dashboard/page.tsx`)
- Base UI kit: Button, Input, Label, Card, StatusBadge (`components/ui/`)
- Seed script with an Admin, Asset Manager, Department Head, Employee, and a
  few sample assets so the app is demoable immediately after setup

## Not yet built (next phases — see roadmap below)

Org Setup tabs (Dept/Category/Employee Directory management UI), Asset
Registration & Directory, Allocation & Transfer, Resource Booking, Maintenance
workflow, Audit Cycles, Reports, Notifications feed. The Prisma schema already
models all of these — building a screen is mostly: server actions/API routes
+ a page under `app/(dashboard)/`.

## Getting started

```bash
npm install

cp .env.example .env
# then edit .env:
#   DATABASE_URL   — point at a local or hosted Postgres instance
#   NEXTAUTH_SECRET — generate with: openssl rand -base64 32

docker compose up -d     # starts Postgres on localhost:5432 (user/pass: postgres/postgres, db: assetflow)
                          # .env.example's DATABASE_URL already matches this — no edit needed if using Docker

npx prisma db push      # create tables from schema.prisma
npm run db:seed         # seed demo data

npm run dev              # http://localhost:3000
```

**Demo logins** (after seeding), all password `password123`:
| Email | Role |
|---|---|
| admin@assetflow.dev | Admin |
| manager@assetflow.dev | Asset Manager |
| depthead@assetflow.dev | Department Head |
| priya@assetflow.dev | Employee |

No local Postgres? Fastest options: [Neon](https://neon.tech) or
[Supabase](https://supabase.com) free tier — create a project, copy the
connection string into `DATABASE_URL`.

## Architecture notes

- **App Router route groups**: `app/(auth)/*` = unauthenticated pages,
  `app/(dashboard)/*` = authenticated shell with sidebar/topbar layout.
- **Role checks live in one place**: `middleware.ts` (route-level) — pages
  should trust the session role rather than re-implementing checks.
- **Asset state machine**: keep all status transitions (Available ↔
  Allocated ↔ Reserved ↔ Under Maintenance ↔ Lost/Retired/Disposed) behind a
  single service module (to be added at `lib/asset-lifecycle.ts`) rather than
  mutating `asset.status` directly from multiple screens. Allocation,
  maintenance, and audit modules should all call into it.
- **Allocation history, not a single "current holder" field**: `AllocationRecord`
  is append-only; the active holder is the row with `status: ACTIVE` (or
  `OVERDUE`) for that asset. This is what makes per-asset allocation history
  and the double-allocation conflict check work.
- **Booking overlap check**: query `Booking` where `assetId` matches, status
  is `UPCOMING`/`ONGOING`, and `startTime < newEnd AND endTime > newStart`.
- **Notifications as events**: when you build allocation/booking/maintenance/
  audit actions, emit a `Notification` row rather than coupling modules
  directly — keeps things reusable per the "clean architecture" requirement.

## Roadmap

1. ~~Auth + scaffold~~ ✅
2. Org Setup (Dept/Category/Employee Directory + role promotion) — unlocks everything else
3. Asset Registration & Directory (search/filter, per-asset history)
4. Allocation & Transfer (conflict handling, transfer workflow, returns)
5. Resource Booking (calendar, overlap validation)
6. Maintenance workflow (approval gate, status sync to asset)
7. Audit Cycles (multi-auditor, discrepancy reports)
8. Dashboard KPIs refinement, Notifications feed, Reports/Analytics
9. Polish: empty/loading/error states, responsive pass, demo script
