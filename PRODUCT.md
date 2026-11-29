# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript, Tailwind CSS v4, shadcn/ui (Radix), Motion, Supabase (Postgres, Auth, Storage) with Drizzle ORM, hosted on Vercel. Chosen by the user from a recommendation.

## Users

Staff of **Tent of Life**, a mid-size hospital in Nigeria with several departments and specialists, 20–100 staff, and an in-patient ward. Roles: admin/management, doctors, nurses, front desk, cashiers, pharmacists, lab scientists, and accountants.

- Front desk, cashier, pharmacy and lab staff work at desktop or laptop stations through long shifts, often with a queue of patients in front of them.
- Nurses and doctors move around the wards with tablets.
- Management and senior staff use phones for quick look-ups, approvals, and checking in from outside the hospital.

## Product Purpose

A single hospital management and medical records system that replaces Tent of Life's current Excel spreadsheets. Version 1 covers patients and records, billing and payments (including HMOs), pharmacy, laboratory, and in-patient care (IPD). Success means staff find any patient in seconds, every naira billed is accounted for, stock and lab results are traceable, and nobody goes back to the spreadsheets.

## Positioning

Built for one hospital, not a generic SaaS product. It fits Tent of Life's own workflows and the Nigerian context (Naira, Paystack/Flutterwave, HMO and NHIA claims, WhatsApp-first communication, unreliable power and internet). It should feel noticeably faster and calmer than the off-the-shelf systems it competes with.

## Operating Context

- Busy hospital: queues at the front desk, cashier and pharmacy; interruptions are constant; tasks must be resumable.
- Connectivity and power are unreliable. Typed work must never be lost, and pages must stay light on data.
- Paper still matters: receipts (A4 and 80 mm thermal), invoices, lab reports and discharge summaries are printed and handed to patients.
- Patients are identified by MRN, name, or phone number, and are often contacted on WhatsApp.
- Existing records live in Excel and will be imported at go-live.

## Capabilities and Constraints

- v1 modules: Patients & records, Billing & payments, Pharmacy, Laboratory, IPD.
- Later: Consultation/EMR, Appointments and scheduling, reports and analytics.
- Until Consultation ships, the pharmacy enters prescriptions directly and reception or the lab creates lab orders.
- Compliance: Nigeria Data Protection Act (NDPA 2023). Role-based access, an audit trail of record views and changes, and consent capture.
- Hosting: Supabase cloud.

## Brand Commitments

- Name: **Tent of Life**.
- Brand colours: **white, blue, and yellow** (binding). No logo supplied yet.
- Visual direction (chosen by the user): **the clean medical standard, played straight**. White, one blue accent, yellow for highlights and warnings only. No themed motif or ornament.
- Craft bar: **Linear** (speed, keyboard-first, crisp and quiet) and **Vercel / Notion** (minimal white UI, excellent typography, generous space).

## Evidence on Hand

No logo, sample receipts, lab report templates, or real data yet. Do not invent patient data beyond clearly marked demo fixtures.

## Product Principles

1. **Speed is the feature.** Every frequent task (find a patient, take a payment, dispense, enter a result) should be quick to finish and doable from the keyboard.
2. **Never lose work.** Drafts survive dropped connections, power cuts and interruptions.
3. **Every naira and every tablet is traceable.** Money and stock movements are explicit, audited, and reversible only by a recorded action.
4. **Calm under pressure.** Interfaces stay quiet so urgent states (critical results, overdue bills, low stock) stand out.
5. **Works on the device in hand.** Desk, ward tablet, or phone: each gets a layout made for it, not a squeezed desktop.

## Accessibility & Inclusion

WCAG 2.2 AA. Full keyboard operation at workstations; touch targets of at least 44 px on tablets and phones; legible in bright ward lighting and on low-end screens.
