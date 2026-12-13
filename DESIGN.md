---
name: FoodTrack
description: Household supermarket price comparator and shared shopping list built as a crisp, high-contrast kitchen ledger.
colors:
  terracotta-clay: "#b84a27"
  terracotta-deep: "#9a3b1e"
  terracotta-wash: "#fdf2ee"
  terracotta-tint: "#f3cfc3"
  receipt-ink: "#0f172a"
  receipt-ink-soft: "#1e293b"
  paper-slate: "#f8fafc"
  card-white: "#ffffff"
  muted-surface: "#f1f5f9"
  hairline-border: "#e2e8f0"
  input-border: "#cbd5e1"
  ink-secondary: "#475569"
  ink-muted: "#64748b"
  ink-faint: "#94a3b8"
  promo-crimson: "#dc2626"
  promo-crimson-ink: "#b91c1c"
  promo-crimson-wash: "#fee2e2"
  estimated-amber-ink: "#92400e"
  estimated-amber-wash: "#fef3c7"
  mercadona-green: "#059669"
  lidl-blue: "#1d4ed8"
  dia-rose: "#e11d48"
  ahorramas-amber: "#d97706"
typography:
  metric:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
    fontFeature: "\"tnum\""
  title:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.56
    letterSpacing: "-0.015em"
  section:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
  badge:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
  mono:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.receipt-ink}"
    textColor: "{colors.card-white}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  button-primary-hover:
    backgroundColor: "{colors.receipt-ink-soft}"
  button-confirmed:
    backgroundColor: "{colors.terracotta-wash}"
    textColor: "{colors.terracotta-deep}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  button-secondary:
    backgroundColor: "{colors.paper-slate}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  input-search:
    backgroundColor: "{colors.paper-slate}"
    textColor: "{colors.receipt-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "10px 14px"
  card-product:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.receipt-ink}"
    rounded: "{rounded.xl}"
    padding: "16px"
  chip-filter:
    backgroundColor: "{colors.muted-surface}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-filter-active:
    backgroundColor: "{colors.receipt-ink}"
    textColor: "{colors.card-white}"
---

# Design System: FoodTrack

## Overview

**Creative North Star: "The Kitchen Ledger"**

FoodTrack is designed as a crisp, utilitarian household ledger where unit prices, weekly promotions, and shared grocery lists scan as fast as a tidy receipt. Every surface prioritizes legibility in two real scenes: comparing options at home and checking items off one-handed under bright supermarket lighting.

The visual language deliberately rejects noisy supermarket-flyer clutter—no starburst promo stickers, no neon discount banners, no heavy drop shadows, and no decorative filler competing with numbers. Instead, cool paper-slate surfaces and pure white bordered cards frame high-contrast receipt ink, while warm Terracotta Clay marks FoodTrack's own identity and unit-price signal cleanly apart from every Spanish supermarket's brand color.

**Key Characteristics:**
- **Receipt-grade clarity:** Tabular numerals, bold effective prices, and deep terracotta unit prices (`€/kg`, `€/L`) make value comparisons instantaneous.
- **Brand-neutral store coding:** FoodTrack's terracotta accent stays completely separate from Mercadona green, Lidl blue, Dia rose, and Ahorramás amber badges.
- **Crisp, nearly flat structure:** Structural 1px borders and whisper-light card lift replace heavy ambient shadows.
- **Mobile-first, one-handed ergonomics:** Generous hit targets, sticky top navigation, and comfortable vertical spacing support fast in-aisle checkoffs.

## Colors

A cool neutral ledger canvas paired with a single warm Terracotta Clay brand accent, reserving distinct pastel-and-ink pairs strictly for supermarket identity and price status.

### Primary
- **Terracotta Clay** (`#b84a27`): Brand lockup pill in the navbar (white `FoodTrackLogo` + white wordmark on `#b84a27`, hovering to `#9a3b1e`), `FoodTrackLogoBadge` on `/pin` and app icons, caret color, and shopping-list checkbox accent.
- **Terracotta Deep** (`#9a3b1e`): Normalized unit-price readouts (`€/kg`, `€/L`) and active `"En lista ✓"` button text for strong contrast on light surfaces.
- **Terracotta Wash** (`#fdf2ee`): Soft background tint for confirmed `"En lista ✓"` controls.
- **Terracotta Tint** (`#f3cfc3`): Border for confirmed `"En lista ✓"` buttons and text-selection highlight.

### Secondary (Store & Status Semantics)
- **Promo Crimson** (`#dc2626` / `#b91c1c` on `#fee2e2`): Active `"Solo ofertas"` toggle and `"Oferta"` pill badge, plus sync failure indicators.
- **Estimated Amber** (`#92400e` on `#fef3c7`): `"Estimado"` expired-promo indicator and database-connection warning callouts.
- **Mercadona Green** (`#059669`): Mercadona store indicator dot/bar (and `#065f46` on `#d1fae5` reserved exclusively for successful cron sync status pills).
- **Lidl Blue** (`#1d4ed8`), **Dia Rose** (`#e11d48`), **Ahorramás Amber** (`#d97706`): Store indicator dots/bars on neutral ink labels so chain identity never collides with status pills (`Oferta`, `Estimado`, `Correcto`).

### Neutral
- **Receipt Ink** (`#0f172a`, hover `#1e293b`): Primary headings, product names, effective prices, active navigation pills, and primary CTA buttons (`+ Lista`, `Entrar`).
- **Paper Slate** (`#f8fafc`): Page canvas background, search input rest surface, and grouped list headers.
- **Card White** (`#ffffff`): Primary card surfaces, select controls, and sticky header fill.
- **Muted Surface** (`#f1f5f9`): Inactive filter chips, purchase-frequency pills, and inline note inputs.
- **Hairline Border** (`#e2e8f0`) & **Input Border** (`#cbd5e1`): 1px structural boundaries on cards, dividers, and form fields.
- **Ink Secondary / Muted / Faint** (`#475569`, `#64748b`, `#94a3b8`): Navigation links, packaging metadata, timestamps, placeholders, and struck-through regular prices.

### Named Rules
**The Store-Neutral Accent Rule.** FoodTrack's own UI accent must remain Terracotta Clay (`#b84a27` / `#9a3b1e`) so it never collides with supermarket chain colors (Mercadona green, Lidl blue, Dia rose, Ahorramás amber). Audit test: no FoodTrack brand mark, unit price, or list-state indicator uses green, blue, rose, or amber.

**The Honest Price Signal Rule.** Only active promotions use Promo Crimson (`#dc2626` / `#fee2e2`), and expired promotions falling back to regular price always wear Estimated Amber (`#92400e` / `#fef3c7`). Audit test: every estimated price badge and promo badge maps strictly to its pricing-domain flag.

## Typography

**Primary Font:** Geist (`Geist, system-ui, -apple-system, sans-serif`), a geometric neo-grotesque with crisp tabular figures ideal for dense price scanning.
**Monospace Font:** Geist Mono (`Geist Mono, ui-monospace, monospace`), used strictly for technical setup commands and environment variable references.

### Hierarchy
- **Metric** (700, `24px` / `1.5rem`, line-height `1.33`, tabular numerals): Active product totals on supermarket summary cards.
- **Title** (700, `18px` / `1.125rem`, line-height `1.56`, tracking `-0.015em`): Brand wordmark, view titles (`Lista de la compra`), and effective product prices.
- **Section** (700, `16px` / `1rem`, line-height `1.5`): Management section headings (`Bandeja "Sin clasificar (Otros)"`, `Últimas sincronizaciones del cron`).
- **Body** (400–600, `14px` / `0.875rem`, line-height `1.43`): Product titles (clamped to 2 lines at semibold `600`), search inputs, empty states, and list item names.
- **Label** (500–600, `12px` / `0.75rem`, line-height `1.33`): Unit prices (`€/kg`, `€/L`), filter chips, buttons, select menus, packaging metadata, and table cells.
- **Badge** (600, `11px` / `0.6875rem`, line-height `1.2`): Inline store marks (`SupermarketMark`), `"Oferta"`, `"Estimado"`, `"Comprado ×N"`, and sync status badges.

## Layout

- **Page container:** Centered single column capped at `1024px` (`max-w-5xl`), with `16px` horizontal padding (`px-4`), `20px` top vertical padding (`py-5`), and extra bottom clearance (`80px` on mobile, `32px` from `640px` upward) so one-handed thumb scrolling never crowds the viewport edge.
- **Product grid:** 2 columns on mobile (`< 640px`, `10px` gutter), 3 columns at `640px` (`sm`), and 4 columns at `1024px` (`lg`, `12px` gutter) to give product packshots generous visual prominence without increasing scroll depth.
- **Vertical rhythm:** `16px` stack spacing (`space-y-4`) across comparator and shopping-list sections; `24px` (`space-y-6`) across management panels.
- **Responsive chrome:** Top header sits cleanly in flow on mobile (`< 640px`) and pins sticky at `top: 0` (`z-30`) on `sm+` with solid `#ffffff` fill and a `1px` bottom border. Primary navigation tabs dock to a fixed bottom thumb bar on `< 640px` (`min-h-11`, `safe-area-inset-bottom`) and inline at top right on `sm+`.

## Elevation & Depth

FoodTrack stays crisp and nearly flat: visual hierarchy comes from `1px` structural borders (`#e2e8f0`) and white cards resting on a Paper Slate (`#f8fafc`) canvas, rather than heavy ambient shadows.

**Shadow Vocabulary:**
- **Card Whisper** (`0 1px 2px 0 rgba(0, 0, 0, 0.05)`): Applied to primary cards (`ProductCard`, filter panel, shopping-list groups, management panels, and PIN card) to give subtle tactile lift off the canvas.

### Named Rules
**The Structural Border Rule.** Separation between surfaces is led by `1px` hairline borders (`#e2e8f0`), with `Card Whisper` as the sole permitted shadow. Audit test: no card, button, or modal introduces medium/large drop shadows or colored glow halos.

## Shapes

- **Cards & panels:** Gently generous `16px` corners (`rounded-2xl`) with `1px` `#e2e8f0` borders.
- **Controls, inputs & thumbnails:** Crisp `12px` corners (`rounded-xl`) for search fields, selects, primary/confirmed action buttons, inline category pickers, and `112px` / `128px`-tall product image frames.
- **Compact utility items:** `8px` corners (`rounded-lg`) for navigation tabs, compact brand badge variants (`28px × 28px`), inline note fields, and remove links (`12px` corners on the `40px × 40px` `/pin` badge).
- **Chips & badges:** Full pill (`9999px`) reserved strictly for status/alert tags (`Oferta`, `Estimado`, `Comprado ×N`, sync status) and filter toggles. Store identity uses unboxed typographic marks (`SupermarketMark`) — a `6px` chain-colored dot + dark ink label inline, and a `3px × 14px` vertical accent bar + `14px` bold heading in store section headers and summary cards.

## Components

- **Responsive Navigation Bar:** Quiet, single-row top header on `sm+` (`#ffffff` with `1px` bottom border, `12px 16px` inner padding, terracotta brand lockup bubble wrapping the white `22px × 22px` `FoodTrackLogo` mark and white bold `FoodTrack` wordmark, and three `8px`-radius nav tabs `Comparador`, `Lista` with live pending badge, and `Gestión` using Receipt Ink fill when active). On `< 640px`, the same `<nav>` docks as a fixed 3-column bottom thumb bar (`min-h-11`, `safe-area-inset-bottom`) while the top header scrolls naturally. Hidden on `/pin`.
- **Primary Action Button (`+ Lista`, `Entrar`):** High-contrast ink button for decisive actions. `12px` radius, Receipt Ink (`#0f172a`) fill, white semibold `12px` text, `6px 12px` padding (`10px` vertical full-width on `/pin`), darkening to `#1e293b` on hover and `50%` opacity when disabled.
- **Confirmed Action Button (`En lista ✓`):** Calm terracotta acknowledgment that an item is already on the list. `12px` radius, Terracotta Wash (`#fdf2ee`) fill, `1px` Terracotta Tint (`#f3cfc3`) border, Terracotta Deep (`#9a3b1e`) text, `6px 12px` padding, shifting to `#fae4dc` on hover.
- **Secondary Utility Button (`Limpiar tachados`):** Low-noise maintenance control. `12px` radius, Paper Slate (`#f8fafc`) fill, `1px` Input Border (`#cbd5e1`), Ink Secondary (`#475569`) text, `6px 12px` padding, darkening to `#f1f5f9` on hover.
- **Supermarket Mark (`SupermarketMark`):** Unboxed, receipt-style store identity with two variants: `inline` (`6px` chain-colored dot + `11px` semibold `slate-700` label) for product cards, inbox rows, and sync tables; and `heading` (`3px × 14px` vertical chain-colored bar + `14px` bold `slate-900` title) for shopping-list store headers and catalog summary cards.
- **Filter & Status Chips:** Pill-shaped (`9999px`) toggles and alert/status tags. Filter chips use `4px 12px` padding (`#f1f5f9` inactive, `#0f172a` active; Promo filter uses `#fef2f2`/`#b91c1c` inactive and `#dc2626`/white active). Status and promo badges use `2px 8px` padding at `11px` semibold with semantic tints.
- **Search Input & Native Selects:** Tactile, fast-focus filter controls. `12px` radius, `1px` `#cbd5e1` border; search input rests on `#f8fafc` (`10px 14px` padding, `14px` text) and transitions to `#ffffff` with `#0f172a` border on focus; selects sit on `#ffffff` (`8px 12px` padding, `12px` medium text).
- **Product Card (Signature Component):** Compact vertical comparison card built for visual packshot scanning and fast unit-price decisions. `16px` radius white card (`12px`/`14px` padding, `1px` `#e2e8f0` border, `Card Whisper` shadow, `#cbd5e1` hover border) pairing a top `SupermarketMark` + discreet `···` overflow menu (holding category filtering, inline category reassignment, and external store link) over a clean white `112px` (`sm: 128px`) contained packshot, optional alert chips (`Oferta`, `Estimado`, `×N`), 2-line title, single-line packaging text, and a `1px`-divided ledger footer with tabular effective price, struck-through regular price on promos, Terracotta Deep unit price (`€/kg`, `€/L`), and the `+ Lista` / `En lista ✓` toggle.
- **Grouped Shopping List Card & Row:** Supermarket-grouped aisle checklist. `16px` radius white container with a Paper Slate (`#f8fafc`) header showing the `SupermarketMark` heading (`as="h2"`) and estimated subtotal, followed by `1px`-divided rows containing a terracotta-accented checkbox (`16px × 16px`), product name (struck through at `65%` opacity when checked), price/unit metadata, borderless-until-focus inline note input (`8px` radius), and subtle `Quitar` action turning red on hover.

## Do's and Don'ts

### Do:
- **Do** use Terracotta Clay (`#b84a27`) and Terracotta Deep (`#9a3b1e`) for FoodTrack's brand mark, unit-price highlights, checkboxes, and `"En lista ✓"` states.
- **Do** render every price, unit price, and count with tabular numerals (`tabular-nums`) so columns and cards align cleanly during fast scanning.
- **Do** keep cards framed by `1px` `#e2e8f0` borders and `Card Whisper` (`0 1px 2px 0 rgba(0, 0, 0, 0.05)`) on the `#f8fafc` canvas.
- **Do** keep all user-facing copy, packaging formats, and currency formatting in Spanish (`es-ES`, `€/kg`, `€/L`).

### Don't:
- **Don't** use green (`#059669` / `#065f46`) or blue (`#1e40af`) as FoodTrack's general UI accent—those hues belong exclusively to Mercadona/sync-success and Lidl badges.
- **Don't** add supermarket-flyer decoration such as starburst promo badges, neon discount banners, gradient text, or heavy drop shadows.
- **Don't** nest bordered cards inside other bordered cards except for the inline category-reassignment drawer when actively toggled open.
- **Don't** add quantity stepper controls to shopping-list rows; quantities remain intentionally captured via the inline note field.
