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

<!-- impeccable:design-map -->
Name: Tent of Life
Colors: primary: clinical-blue oklch(0.52 0.18 256); secondary: brand-yellow oklch(0.86 0.165 88); tertiary: alarm-red oklch(0.56 0.2 25); neutral: ink oklch(0.21 0.012 255) (+2 more in the sidecar)
Fonts: Inter (headline, title, figure, body, label); Geist Mono (identifier)
Spacing: row 40px, control 36px, cell-x 12px, panel 20px, section 32px, gutter-mobile 16px, gutter-desktop 32px
Radius: sm 4.8px, md 6.4px, lg 8px, xl 11.2px, full 9999px
North Star: "The Quiet Ward"
Rules:
- The One Blue Rule. Blue is reserved for action, selection and focus.
- The Yellow Means Something Rule. Yellow appears only on the brand mark, a highlight or a warning.
- The Red Is Money or Medicine Rule. Red marks money owed, allergies, critical results and errors, and nothing else.
- The Tabular Figures Rule. Every number a person compares (counts, naira, times, phone numbers, bed counts) is set with tabular numerals.
- The Mono Is For Codes Rule. Geist Mono is used only for identifiers a person reads or copies character by character.
- The Flat Page Rule. Nothing that sits in the page flow casts a shadow.
Elevation:
- Float: 0 1px 2px oklch(0.21 0.02 256 / 0.06), 0 8px 24px -6px oklch(0.21 0.02 256 / 0.14)
Don't:
- Don't use yellow as text on white, or as decoration.
- Don't add shadows to panels in the page flow.
- Don't nest a bordered panel inside another bordered panel.
- Don't use a big-number "hero metric" block; figures stay at 1.875rem or smaller and sit inside working panels.
- Don't use more than one primary button in a screen region.
Do:
- Do set every comparable number in tabular numerals.
- Do keep clinical blue for action, selection and focus only.
- Do say what happens next in empty states and errors ("Check the spelling, or search by phone number or MRN").
- Do label demo or sample data visibly until real data is connected.
- Do give every interactive element hover, focus, disabled and loading states, with skeletons instead of spinners for loading content.
Full: .impeccable/design-full.md (read a section when you need its detail)
