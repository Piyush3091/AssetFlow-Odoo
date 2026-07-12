# AssetFlow

Enterprise Asset & Resource Management System — Odoo Hackathon build.

Next.js (App Router) + TypeScript + Prisma/PostgreSQL + NextAuth + Tailwind.

## What's scaffolded so far

**Phase 1 — Auth + Foundation** ✅
- Full Prisma schema covering the entire domain
- NextAuth credentials auth, employee-only signup, role-based middleware
- Dashboard shell with live KPI queries
- Base UI kit

**Phase 2 — Organization Setup** ✅ (Admin only, `/org-setup`)
- **Departments tab**: create/deactivate, parent hierarchy, head assignment
- **Asset Categories tab**: create with optional custom fields (e.g. warranty period)
- **Employee Directory tab**: the only screen that can promote an Employee to
  Department Head / Asset Manager / Admin (`app/api/employees/[id]/route.ts`)
  — enforced server-side, not just hidden in the UI. Admins can't demote or
  deactivate themselves from this screen (guards against self-lockout).
- Every create/update writes an `ActivityLog` row and role changes fire a
  `Notification` to the affected employee.

**Phase 3 — Asset Registration & Directory** ✅ (`/assets`)
- Register: auto Asset Tag (AF-0001…), category, serial, acquisition
  date/cost, condition, location, photo/document URLs, bookable flag
- Search/filter by tag/serial/name (also covers QR — the QR encodes the
  Asset Tag), category, status, department, location
- Per-asset detail page: editable fields (status excluded — see lifecycle
  service below), QR code, allocation history, maintenance history

**Phase 4 — Allocation & Transfer** ✅ (`/allocations`, actions on `/assets/[id]`)
- `lib/asset-lifecycle.ts` — the central lifecycle service, finally built.
  `allocateAsset`, `returnAsset`, `requestTransfer`, `resolveTransfer`, and
  `syncOverdueAllocations` all live here; every Asset/AllocationRecord status
  change goes through it instead of a direct Prisma write in a route.
- Allocate to employee or department from the asset detail page (Asset
  Manager/Admin), blocked with "currently held by X" if not Available
- Transfer Request → Approve/Reject (Asset Manager/Department Head) →
  re-allocated, old `AllocationRecord` closed out, new one opened
- Return flow with condition check-in note, asset reverts to Available
- Overdue allocations auto-flagged (`syncOverdueAllocations`, run lazily on
  page/API load — no scheduler in this stack) and feed the dashboard banner
  + `/allocations?filter=overdue`

## Not yet built (next phases)

Resource Booking, Maintenance workflow, Audit Cycles, Reports, Notifications
feed UI.

⚠️ **If you already ran `db:seed` before this update**: the schema gained one
new enum value (`ROLE_CHANGED` on `NotificationType`). Run `npx prisma db push`
again before restarting the dev server.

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
- **Asset state machine**: all status transitions (Available ↔ Allocated ↔
  Reserved ↔ Under Maintenance ↔ Lost/Retired/Disposed) go through
  `lib/asset-lifecycle.ts` rather than a direct `asset.status` write from a
  route. Allocation/Transfer (Phase 4) is built against it now; Maintenance
  (Phase 6) and Audits (Phase 7) should extend the same module rather than
  duplicating status-mutation logic.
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
2. ~~Org Setup (Dept/Category/Employee Directory + role promotion)~~ ✅
3. ~~Asset Registration & Directory (search/filter, per-asset history)~~ ✅
4. ~~Allocation & Transfer (conflict handling, transfer workflow, returns)~~ ✅
5. Resource Booking (calendar, overlap validation) ← next
6. Maintenance workflow (approval gate, status sync to asset)
7. Audit Cycles (multi-auditor, discrepancy reports)
8. Dashboard KPIs refinement, Notifications feed, Reports/Analytics
9. Polish: empty/loading/error states, responsive pass, demo script
