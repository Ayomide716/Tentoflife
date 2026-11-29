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

Every record on screen is demo data until Supabase is connected. To connect it, copy `.env.example` to `.env.local` and fill in the project's URL and keys.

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
