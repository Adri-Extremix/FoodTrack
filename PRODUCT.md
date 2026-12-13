# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are members of a single household in Spain comparing everyday supermarket prices and coordinating grocery shopping together.

Secondary audience (planned, not yet built): other households in Spain if FoodTrack is opened beyond private use later.

## Product Purpose

FoodTrack helps household shoppers buy groceries for less by comparing normalized unit prices (€/kg, €/L) and total prices across Spanish supermarkets, then turning those choices into a shared shopping list.

Success means quickly finding the best-value option for an everyday product—even when brand names differ across stores—and checking items off reliably while walking the aisles.

## Positioning

Unlike generic shopping list apps or single-chain store apps, FoodTrack normalizes unit pricing across competing Spanish supermarkets (starting with Mercadona and Lidl) onto one shared canonical category tree without requiring loyalty-program lock-in, automatically expiring weekly promos back to estimated regular prices, and preserving manual user category corrections across automated catalog syncs.

## Operating Context

- **At-home planning:** Comparing prices across stores, browsing by category or active promotions, and assembling the shared shopping list before heading out.
- **In-store mobile use:** One-handed phone usage while shopping to work through the list grouped by supermarket and check off purchased items.
- **Automated catalog cadence:** Scheduled syncs run twice weekly (Monday and Friday via GitHub Actions) against Mercadona's catalog and Lidl's weekly offers, plus manual on-demand runs.
- **Household sharing:** Shared list and optional shared household PIN (`APP_ACCESS_PIN`) rather than individual user accounts.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - Accent-insensitive search across product name, brand, and category (`/comparador`), with supermarket, category, and active-promo filters.
  - Sorting by unit price (€/kg or €/L), total price, purchase frequency (`purchaseCount`), recency (`lastPurchasedAt`), and name.
  - Canonical Mercadona category tree used to classify Lidl products; uncategorized items land in `Otros` and can be reassigned inline or via the `/gestion` inbox with `categorySource = 'manual'`, which syncs never overwrite.
  - Two-price model (active weekly promo price during `[promoValidFrom, promoValidUntil]`, falling back to `regularPrice` flagged as estimated once expired). Lidl-Plus-only prices without a general price are excluded.
  - Shared household shopping list (`/`, with `/lista` redirecting to `/`) grouped by supermarket with estimated subtotals, optional free-text notes, and purchase-frequency tracking on check. Quantities are intentionally omitted from list items (captured in notes if needed).
  - Sync run visibility and uncategorized-item triage (`/gestion`), plus optional household PIN gate (`/pin`).
- **Durable constraints:**
  - **€0/month operating budget:** Must stay within free-tier hosting, database, and scheduled sync limits (currently Vercel Hobby, Neon PostgreSQL, and GitHub Actions).
  - **Spanish-only UI and conventions:** All user-facing copy, packaging formats (`700 g`, `6 x 330 ml`, `1,5 l`, `12 uds`), and unit pricing (`€/kg`, `€/L`) are in Spanish.
  - **Multi-supermarket extensibility:** Currently Mercadona and Lidl; future expansion to additional Spanish chains (e.g., Dia, Ahorramás) must remain possible without breaking the canonical category model.
- **Open decisions:**
  - Multi-household access model (accounts, workspaces, or invite links) if FoodTrack is opened beyond the initial household.
  - Order and collector strategy for adding Dia, Ahorramás, or other Spanish chains.

## Brand Commitments

- **Name:** FoodTrack.
- **Language:** Spanish-only user-facing copy (`lang="es"`).

## Evidence on Hand

- Live data collectors and catalog sync for Mercadona (`src/collectors/mercadona.ts`) and Lidl (`src/collectors/lidl.ts`), verified against live endpoints.
- Working Next.js 16 web app with Shared Shopping List (`/`), Comparator (`/comparador`), Management (`/gestion`), and PIN gate (`/pin`).
- Data model documentation (`docs/diagrams/data-model.png`) and MVP specification (`odd/tasks/foodtrack-mvp.md`).
- **Absences not to fabricate:** No external user testimonials, third-party price benchmarks, multi-household usage metrics, or custom brand photography/logo assets beyond the existing text mark.

## Product Principles

1. **Real unit value first:** Surface honest €/kg and €/L comparisons and clearly distinguish active promos from estimated post-promo prices.
2. **Fast in the aisle, clear at home:** Support quick one-handed mobile checkoffs in-store and effortless cross-store comparison when planning.
3. **Human overrides win:** Manual category assignments and household shopping choices are never clobbered by automated syncs.
4. **Simple over bloated:** Keep workflows lean (no quantity counters on list items, no loyalty-card complexity, no heavy account setup until needed).
5. **Sustainable at €0/month:** Architecture, sync cadence, and future supermarket additions must respect zero-cost personal hosting limits.
