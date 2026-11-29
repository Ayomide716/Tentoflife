# Tent of Life

Hospital management and medical records for Tent of Life. Built with Next.js, Tailwind CSS, shadcn/ui and Supabase.

- `PRODUCT.md`: who this is for and what it must do
- `DESIGN.md`: the design system (colours, type, components, rules)
- `docs/PLAN.md`: the build plan and phases

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key. Sign-in is required; public sign-ups are off, so staff accounts are created by an administrator.

Live at https://tent-of-life.vercel.app. Modules: Today, Patients (records, import), Billing (bills, payments, receipts, HMO claims, end of day, price list), Pharmacy (batches, dispensing), Laboratory (orders, results, reports), Wards (bed board, admissions, discharge) and Settings (staff, hospital details, audit log). See `docs/HANDOVER.md` for go-live steps and roles.

## Database

Supabase (Postgres 17). The schema lives in `supabase/migrations/`, applied in filename order:

- `staff` (one row per login, with a role), `hmos`, `patients` (MRN assigned automatically as `TOL-000001`, …) and `audit_log`
- Row-level security on every table: only active staff can read or write; anonymous visitors get nothing
- Every patient insert, update and record view is written to `audit_log` (NDPA); only administrators can read it

`src/lib/supabase/database.types.ts` is generated from the live schema. Regenerate it after a migration from Supabase → Project → API Docs, or with the Supabase CLI: `supabase gen types typescript --project-id fcuxhwveefytpyvpmwmc > src/lib/supabase/database.types.ts`.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm format       # Prettier, with Tailwind class sorting
```

## Keyboard

- `⌘K`, `Ctrl+K` or `/`: find a patient by name, MRN or phone, or jump anywhere
- `G` then `T` / `P` / `B` / `R` / `L` / `W`: Today, Patients, Billing, Pharmacy, Laboratory, Wards
- `⌘B`: collapse the sidebar
