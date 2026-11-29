---
version: 1
slug: "src-app-app-layout-tsx"
primary_target: "src/app/(app)/layout.tsx"
related_targets: ["src/app/(app)/page.tsx","src/app/(app)/patients/page.tsx"]
---

# App shell, Dashboard and Patients (Operate)

Scope: the authenticated app shell (sidebar, top bar, ⌘K command palette, global patient search) plus the first two working screens, Today (dashboard) and Patients. Every later module lives inside this shell.

Audience and task: hospital staff mid-shift with a queue in front of them. They find a patient by MRN, name or phone in seconds, see what needs action today, and jump into a module. Demo data only until Supabase is connected; it is labelled as demo data.

## Direction contract

THESIS: The category standard played straight: a calm white tool that disappears into the work, at Linear and Notion's level of finish. It refuses the cluttered, multi-coloured hospital-system dashboard and the hero-metric KPI template.
OWN-WORLD: White content surface, a faintly cool grey second layer for the sidebar and toolbars, one clinical blue for primary actions, selection and focus, and Tent of Life yellow kept to the brand mark, highlights and warnings. Inter with tabular numerals for every figure and naira amount; Geist Mono only for MRNs and IDs. 8 px radius, hairline borders, soft offset shadows only on floating layers. Dense 40 px table rows.
STORY: Staff land on Today and see what needs them: queues by department, beds, money taken and owed, items needing attention. They press ⌘K or `/` from anywhere to find a patient or run an action. Patients is a fast, filterable register.
FIRST VIEWPORT: Left sidebar (brand mark, module navigation, user at the bottom). Top bar with the global patient search field, the "Register patient" primary action and the demo-data label. Today: a one-line greeting and date header, a dense strip of department queues, then the Needs attention list (so a critical result is always above the fold), then a two-column area of today's payments and bed occupancy.
FORM: canon (category standard), chosen by the user; craft bar Linear and Vercel/Notion. seed:319db157b9d99778
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
