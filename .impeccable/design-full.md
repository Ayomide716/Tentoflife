---
name: Tent of Life
description: A calm, fast hospital system for Tent of Life staff, in white, clinical blue and brand yellow.
colors:
  clinical-blue: "oklch(0.52 0.18 256)"
  brand-yellow: "oklch(0.86 0.165 88)"
  yellow-wash: "oklch(0.97 0.05 95)"
  yellow-ink: "oklch(0.42 0.09 75)"
  ward-white: "oklch(1 0 0)"
  ink: "oklch(0.21 0.012 255)"
  quiet-ink: "oklch(0.5 0.012 256)"
  cool-panel: "oklch(0.982 0.003 256)"
  muted-wash: "oklch(0.967 0.004 256)"
  selection-wash: "oklch(0.955 0.012 256)"
  hairline: "oklch(0.918 0.005 256)"
  field-line: "oklch(0.888 0.006 256)"
  alarm-red: "oklch(0.56 0.2 25)"
  alarm-wash: "oklch(0.97 0.02 25)"
  info-wash: "oklch(0.965 0.022 256)"
  settled-green: "oklch(0.55 0.13 155)"
typography:
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.005em"
  figure:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: '"tnum", "cv11", "ss01"'
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: '"cv11", "ss01"'
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
  identifier:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "4.8px"
  md: "6.4px"
  lg: "8px"
  xl: "11.2px"
  full: "9999px"
spacing:
  row: "40px"
  control: "36px"
  cell-x: "12px"
  panel: "20px"
  section: "32px"
  gutter-mobile: "16px"
  gutter-desktop: "32px"
components:
  button-primary:
    backgroundColor: "{colors.clinical-blue}"
    textColor: "{colors.ward-white}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  button-outline:
    backgroundColor: "{colors.ward-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "32px"
  filter-chip:
    backgroundColor: "{colors.selection-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "32px"
    padding: "0 12px"
  input:
    backgroundColor: "{colors.ward-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "36px"
  nav-item-active:
    backgroundColor: "{colors.selection-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "32px"
  demo-label:
    backgroundColor: "{colors.yellow-wash}"
    textColor: "{colors.yellow-ink}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
---

# Design System: Tent of Life

## Overview

**Creative North Star: "The Quiet Ward"**

A well-run ward is quiet. Everything has a place, nothing shouts, and when something is wrong it is obvious at once. This system is the category standard, played straight: a white, hairline-ruled working tool at the finish level of Linear and Notion, where Tent of Life's blue does the work and its yellow is saved for the moments that matter.

Density is a feature. Staff work through queues on desktops, tablets and phones, so screens favour 40 px table rows, compact panels and figures set in tabular numerals over decorative space. Colour carries meaning, not mood: blue is action, selection and focus; yellow is the brand mark, highlights and "getting tight"; red is only for money owed, allergies and critical results.

**Key Characteristics:**

- White work surfaces with a faintly cool second layer for the sidebar.
- One clinical blue for every primary action, selection and focus ring.
- Brand yellow as a wash for highlights and warnings, never as text on white.
- Inter with tabular numerals for every figure and naira amount; Geist Mono only for MRNs and IDs.
- Hairline borders and dividers instead of shadows; shadows only on floating layers.

## Colors

Restrained: white and cool neutrals, one blue that works, and yellow and red that only ever mean something.

### Primary

- **Clinical Blue** (`clinical-blue`): primary buttons, the active filter, focus rings, the caret, links on hover and the occupied segments of a bed meter. It is the only saturated colour that appears on an ordinary screen.

### Secondary

- **Tent Yellow** (`brand-yellow`): the brand mark's light, a ward that is nearly full, and the warning tone. It is used as a fill or a wash, never as text on white (it fails contrast).
- **Yellow Wash / Yellow Ink** (`yellow-wash`, `yellow-ink`): the background and text of yellow-toned labels (the demo-data label, warnings, text selection, the user avatar).

### Tertiary (states)

- **Alarm Red** (`alarm-red`) on **Alarm Wash** (`alarm-wash`): balances owed, allergies, critical results and validation errors.
- **Info Wash** (`info-wash`): admitted-patient chips and informational attention rows, with blue text.
- **Settled Green** (`settled-green`): a confirmed or successful state. It is also the fourth colour in charts.

### Neutral

- **Ward White** (`ward-white`): page and panel background.
- **Cool Panel** (`cool-panel`): sidebar layer.
- **Muted Wash** (`muted-wash`): hover rows, the search trigger, skeletons and empty meter segments.
- **Selection Wash** (`selection-wash`): the active nav item and active filter chip.
- **Ink** (`ink`) and **Quiet Ink** (`quiet-ink`): primary and secondary text.
- **Hairline** (`hairline`) and **Field Line** (`field-line`): dividers and borders; form-control borders.

### Named Rules

**The One Blue Rule.** Blue is reserved for action, selection and focus. If something blue cannot be clicked or isn't selected, it should not be blue.

**The Yellow Means Something Rule.** Yellow appears only on the brand mark, a highlight or a warning. Never as decoration and never as text on white.

**The Red Is Money or Medicine Rule.** Red marks money owed, allergies, critical results and errors, and nothing else.

## Typography

**Body Font:** Inter (self-hosted via next/font, with ui-sans-serif and system-ui as fallbacks)
**Label/Mono Font:** Geist Mono, for MRNs, enrollee IDs and receipt numbers only

**Character:** One workhorse sans for everything, tuned with Inter's straight-tailed alternates (`cv11`, `ss01`), and a mono that appears only where staff must read a code character by character.

### Hierarchy

- **Headline** (600, 1.5rem, 1.25, -0.015em): the page title and the greeting on Today. 1.25rem on phones.
- **Title** (600, 0.9375rem, 1.4): section headings and panel titles.
- **Figure** (600, 1.875rem, tabular): queue counts and the payments total. Never larger.
- **Body** (400, 0.875rem, 1.45): the default for everything, including table cells.
- **Label** (500, 0.75rem): table headers, secondary lines under names, and metadata. 0.8125rem for supporting lines in panels.

### Named Rules

**The Tabular Figures Rule.** Every number a person compares (counts, naira, times, phone numbers, bed counts) is set with tabular numerals.

**The Mono Is For Codes Rule.** Geist Mono is used only for identifiers a person reads or copies character by character. Never for headings, labels or decoration.

## Layout

A fixed left sidebar (256 px, collapsible to icons with ⌘B, a sheet on phones) beside a sticky 56 px top bar holding the global patient search. Content sits in a centred column capped at 1280 px with 16 px gutters on phones, 24 px on tablets and 32 px on desktop; pages start 24–32 px below the top bar.

Sections are separated by 32 px; a section's title sits 12 px above its panel. Tables use 40 px rows with 12 px cell padding and 16–20 px outer padding. On narrow screens tables drop columns (phone, coverage, last visit) and fold the MRN into the secondary line rather than scrolling sideways. The queue strip runs four across on desktop and two by two on phones.

## Elevation & Depth

Flat by default. Depth comes from the cool sidebar layer, hairline borders and tonal washes. Shadows appear only on layers that float above the page: menus, the command palette, sheets and toasts.

### Shadow Vocabulary

- **Float** (`box-shadow: 0 1px 2px oklch(0.21 0.02 256 / 0.06), 0 8px 24px -6px oklch(0.21 0.02 256 / 0.14)`): popovers, menus and the command palette.

### Named Rules

**The Flat Page Rule.** Nothing that sits in the page flow casts a shadow. If a panel needs to stand out, give it a border or a wash.

## Shapes

Gently rounded and consistent: 8 px on panels and the command palette, 6.4 px on buttons, inputs and chips, 4.8 px on inline tags such as bed numbers, and fully round only for avatars, count badges and the demo-data label. Panels are single bordered containers divided internally by hairlines; panels are never nested inside panels.

## Components

### Buttons

- **Shape:** gently rounded (6.4 px).
- **Primary:** clinical blue with white text, 36 px tall in the top bar and page headers, 32 px inside panels. One primary action per screen region.
- **Outline / Ghost:** white with a hairline border, or no border, for secondary actions (Call, WhatsApp, Cancel, Clear filters).
- **Focus:** a 2 px clinical-blue ring offset by 2 px, on every interactive element.

### Chips

- **Style:** filter chips are borderless and quiet at rest; the active chip gets the selection wash, a faint blue border and a blue count.
- **Tags:** inline tags (bed numbers) use the info wash with blue text.

### Cards / Containers

- **Corner Style:** 8 px.
- **Background:** ward white on a ward-white page, separated by a hairline border.
- **Shadow Strategy:** none (see The Flat Page Rule).
- **Internal Padding:** 16 px on phones, 20 px on larger screens.

### Inputs / Fields

- **Style:** a field-line border on white, 36 px tall, 6.4 px radius, with leading icons in quiet ink.
- **Focus:** the clinical-blue ring.
- **Error:** an alarm-red border and a one-line message under the field that names the problem and the fix ("Enter an 11-digit Nigerian number, like 0803 123 4567").

### Navigation

- **Sidebar:** 32 px items with a 16 px icon and medium-weight label; the active item gets the selection wash and semibold text. Counts sit at the right as small round badges (red wash for urgent items). Settings and the signed-in user sit at the bottom.
- **Command palette:** ⌘K, Ctrl+K or `/` from anywhere. It searches patients by name, MRN or phone digits, then offers actions and navigation. "G" then a letter jumps between modules.

### Attention row

A full-width list row with a 28 px tinted icon tile (red, yellow or blue wash matching the tone), a medium-weight title, a one-line detail in quiet ink, and the owning module named at the right. The whole row is the link.

### Bed meter

One small segment per bed in a ward: blue for occupied, muted wash for free, and the whole ward turns yellow when one bed or none is left. The text beside it always states the same fact, so colour is never the only signal.

## Do's and Don'ts

### Do:

- **Do** set every comparable number in tabular numerals.
- **Do** keep clinical blue for action, selection and focus only.
- **Do** say what happens next in empty states and errors ("Check the spelling, or search by phone number or MRN").
- **Do** label demo or sample data visibly until real data is connected.
- **Do** give every interactive element hover, focus, disabled and loading states, with skeletons instead of spinners for loading content.

### Don't:

- **Don't** use yellow as text on white, or as decoration.
- **Don't** add shadows to panels in the page flow.
- **Don't** nest a bordered panel inside another bordered panel.
- **Don't** use a big-number "hero metric" block; figures stay at 1.875rem or smaller and sit inside working panels.
- **Don't** use more than one primary button in a screen region.
