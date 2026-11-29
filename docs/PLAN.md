# Tent of Life — Clinic System Plan

A custom clinic management and medical records system built for **Tent of Life**, a single clinic in Nigeria. It is built to feel premium: fast, calm, precise, and a pleasure to use for a full shift.

> Status: **All v1 phases (0–6) are built and deployed** at https://tent-of-life.vercel.app. What's left before go-live is the clinic's own setup (hospital details, prices, opening stock, staff, patient import) and a supervised trial day; see `docs/HANDOVER.md`. Not built yet: Paystack online payments (payments by Paystack are recorded manually with their reference), purchase orders, email/SMS/WhatsApp sending, and an offline mode. Appointments and the doctor's consultation module come later (see **Later**).

---

## 1. What we're building first

| Module                 | What it covers                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patients & records** | Registration, MRN, demographics, next of kin, HMO/insurance details, allergies and history, documents and uploads, a full patient timeline, and global search by MRN, name or phone |
| **Billing & payments** | Service and price catalogue, invoices, deposits, receipts, part-payments, refunds, HMO claims and authorisation codes, and Paystack/Flutterwave links and POS                       |
| **Pharmacy**           | Drug catalogue, stock by batch and expiry, suppliers and purchase orders, dispensing against a prescription or as a walk-in sale, low-stock and expiry alerts                       |
| **Laboratory**         | Test catalogue with reference ranges, orders, sample collection and tracking, result entry and approval, branded PDF reports sent over WhatsApp or email                            |
| **IPD (in-patient)**   | Wards and beds board, admission, transfers, nursing notes and vitals, medication administration, daily charges, discharge summary                                                   |

**Gap to resolve:** without the Consultation module, prescriptions and lab orders have no doctor-side origin. For v1, the pharmacy enters prescriptions directly and reception or the lab creates lab orders. When Consultation ships, it becomes the source of both.

## 2. Market specifics (Nigeria / Africa)

- **Money:** Naira (₦) first, with multi-currency ready. Payments through **Paystack** (primary) and **Flutterwave**, plus cash, transfer and POS terminal reconciliation.
- **Insurance:** HMOs and NHIA schemes: enrolee IDs, authorisation codes, tariffs per HMO, monthly claims batches.
- **Messaging:** WhatsApp first (Meta Cloud API) with SMS fallback (Termii). Used for receipts, lab results and reminders.
- **Compliance:** Nigeria Data Protection Act (NDPA 2023). Consent capture, an audit trail on every record view and change, encryption at rest, role-based access, data export and deletion on request.
- **Connectivity:** unreliable power and networks. The app must be light on data, survive a dropped connection mid-task (draft autosave, retry queues), and install as a PWA. An offline-capable front desk comes later.

## 3. Stack

- **App:** Next.js (App Router, React Server Components), TypeScript (strict)
- **UI:** Tailwind CSS v4, shadcn/ui (Radix) as owned components, Motion for animation, Lucide icons
- **Data:** Supabase Postgres with SQL migrations in `supabase/migrations/` and generated TypeScript types, accessed through supabase-js under row-level security; Zod validation shared between client and server
- **Auth:** Supabase Auth with staff accounts and roles
- **Files:** Supabase Storage for documents and lab reports
- **Jobs:** Inngest or Trigger.dev for messaging, PDF generation and claims batches
- **Hosting:** Vercel (app) + Supabase cloud (data); error tracking with Sentry; product analytics with PostHog
- **Quality:** Vitest for unit tests, Playwright for end-to-end tests, GitHub Actions CI

**Single clinic:** built for one clinic, so there is no multi-tenant layer. Records carry an optional `branch_id` in case Tent of Life opens a second location.

**Roles:** Owner/Admin, Doctor, Nurse, Front desk, Cashier, Pharmacist, Lab scientist, Accountant. Permissions are configurable by the clinic admin.

## 4. Design direction

The product is a tool people use for eight hours straight, so premium means **precision and restraint** (Impeccable's _Operate_ mode), not decoration.

- **One design system, written down first:** `DESIGN.md` via `/impeccable init`. It covers tokens (colour, type scale, spacing, radius, elevation), states, and density.
- **Typography:** one high-quality sans with tabular numbers for money and lab values (e.g. Inter Display / Geist), plus a mono for IDs.
- **Colour:** Tent of Life's white, blue and yellow. White surfaces, blue as the working brand colour, yellow saved for highlights. Status colours (paid, overdue, critical result) are used sparingly so they mean something. Light and dark themes from day one.
- **Speed you can feel:** a ⌘K command palette everywhere, keyboard shortcuts for frequent actions, optimistic updates, and instant search.
- **Motion with purpose (Emil Kowalski's rules):** under 200 ms for UI responses, no animation on high-frequency actions, and spring-based panels and sheets. Respect `prefers-reduced-motion`.
- **Data-dense but legible:** tables with sticky headers, virtualised rows, inline filters and saved views; side sheets instead of page hops.
- **Printing matters:** receipts, invoices, lab reports and discharge summaries are designed as carefully as the screens (A4 + 80 mm thermal).
- **Public website (optional):** built separately with Taste Skill if Tent of Life wants one.

## 5. Performance & quality budgets

| Metric                  | Target                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------- |
| LCP (app shell, 4G)     | < 1.5 s                                                                                |
| INP                     | < 100 ms                                                                               |
| First-load JS per route | < 150 KB gzipped                                                                       |
| Patient search response | < 150 ms p95                                                                           |
| Accessibility           | WCAG 2.2 AA; full keyboard use                                                         |
| Test coverage           | every money calculation and stock movement unit-tested; e2e on each module's main flow |

## 6. Build phases

**Phase 0 — Foundation (≈2 wks)**
Repo scaffold, CI, `DESIGN.md` + tokens + core components, staff auth, roles and permissions, audit log, app shell (sidebar, top bar, ⌘K, global patient search), and seed/demo data.

**Phase 1 — Patients & records (≈2 wks)**
Registration with duplicate detection, patient profile and timeline, documents, HMO details, consent.

**Phase 2 — Billing & payments (≈3 wks)**
Service catalogue and tariffs (per HMO), invoices and receipts, deposits and wallet, Paystack/Flutterwave, cashier end-of-day, HMO claims, printable receipts.

**Phase 3 — Pharmacy (≈3 wks)**
Catalogue, batches and expiry, purchase orders and receiving, dispensing (billed through Phase 2), stock adjustments, alerts and reports.

**Phase 4 — Laboratory (≈2–3 wks)**
Test catalogue and panels, orders, sample barcodes, result entry with flagging of abnormal values, approval, PDF reports, WhatsApp delivery.

**Phase 5 — IPD (≈3 wks)**
Wards and beds board, admissions, nursing notes and vitals charts, medication administration, running bill, discharge.

**Phase 6 — Go-live (≈2 wks)**
Import existing patient records, staff training, a printed quick-reference guide, and optionally a public website for Tent of Life.

**Later:** Consultation/EMR (notes, ICD-10, e-prescribing, lab ordering), Appointments and doctor schedules, reports and analytics dashboard, patient portal, an offline-first front desk.

## 7. Installed Claude Code skills (`.claude/skills/`)

| Skill                                                                                                                                                                                                                                             | Source                               | Used for                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| `impeccable`                                                                                                                                                                                                                                      | pbakaus/impeccable                   | design system, critique, audit, polish           |
| `design-taste-frontend`                                                                                                                                                                                                                           | Leonxlnx/taste-skill                 | the clinic's public website (optional)           |
| `emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `animation-performance`, `choreograph`, `find-animation-opportunities`, `apple-design`, `gestures`, `animation-vocabulary`, `pick-ui-library`, `learn-taste`, `break-ui` | emilkowalski/skills                  | motion and interaction craft                     |
| `ui-ux-pro-max`, `design-system`, `ui-styling`                                                                                                                                                                                                    | nextlevelbuilder/ui-ux-pro-max-skill | palettes, type pairings, shadcn/Tailwind styling |
| `react-best-practices`, `composition-patterns`, `react-view-transitions`, `web-design-guidelines`, `vercel-optimize`, `writing-guidelines`                                                                                                        | vercel-labs/agent-skills             | React/Next.js performance, UI guidelines, copy   |
| `webapp-testing`                                                                                                                                                                                                                                  | anthropics/skills                    | Playwright checks of the running app             |

## 8. Decisions & open questions

- **Decided:** built for one clinic, Tent of Life. No SaaS pricing or multi-clinic support.
- **Decided:** no sample documents are available yet, so receipts, invoices and lab reports will be designed from scratch.
- **Decided — hosting:** Supabase cloud.
- **Decided — brand colours:** white, blue and yellow. No logo yet.
- **Context:** mid-size hospital (20–100 staff, several departments, in-patient ward), currently on Excel, using desktops, tablets and phones. See `PRODUCT.md`.
