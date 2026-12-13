# FoodTrack

Personal supermarket price comparator for **Mercadona** and **Lidl** (Spain), built with **Next.js 16 (App Router + TypeScript)**, **Drizzle ORM**, **Neon (PostgreSQL)**, **Vercel (Hobby)**, and **GitHub Actions**.

## Architecture

- **Data model:** See [docs/diagrams/data-model.png](docs/diagrams/data-model.png) (`categories`, `products`, `product_prices`, `price_history`, `shopping_list_items`, `sync_runs`).
- **Domain logic (`src/domain/`):**
  - `pricing.ts`: returns active `promoPrice` during `[promoValidFrom, promoValidUntil]` and automatically falls back to `regularPrice` marked as estimated once expired; computes €/kg or €/L unit prices.
  - `units.ts`: parses Spanish packaging formats (`700 g`, `6 x 330 ml`, `1,5 l`, `12 uds`).
  - `category-rules.ts`: classifies Lidl items against Mercadona's canonical category tree (`Otros` fallback).
- **Collectors & sync (`src/collectors/`, `src/sync/`):**
  - `MercadonaCollector`: syncs Mercadona's category tree and live product catalog (`MERCADONA_WAREHOUSE`, default `mad1`).
  - `LidlCollector`: paginates Lidl's in-store search API (`/q/api/search`, `LIDL_SEARCH_URL`), filters to food items, skips Lidl-Plus-only items without a general price, and stores `oldPrice` + validity dates.
  - `run-sync.ts`: upserts products without overwriting manual categories (`category_source = 'manual'`), logs `sync_runs`, and writes `price_history` only on price changes.
- **UI views:**
  - `/` — Shared household shopping list grouped by supermarket with estimated subtotals, notes, and purchase-frequency tracking on check (`/lista` redirects to `/`).
  - `/comparador` — Search & Comparator (accent-insensitive across name, brand, and category; sort by €/kg or €/L, total price, most frequent, recently purchased; inline category reassignment).
  - `/gestion` — Uncategorized (`Otros`) inbox for 1-click reclassification + cron sync status.
  - `/pin` — Optional shared household PIN gate (`APP_ACCESS_PIN`).

## Local Setup

1. Create a free PostgreSQL database in [Neon](https://neon.tech) (no credit card required).
2. Copy `.env.example` to `.env.local` and paste your Neon `DATABASE_URL` (optionally set `APP_ACCESS_PIN`):
   ```bash
   cp .env.example .env.local
   ```
3. Push the schema and run the first sync:
   ```bash
   pnpm db:push
   pnpm sync
   ```
4. Start the development server:
   ```bash
   pnpm dev
   ```

## Deployment (Vercel + GitHub Actions — 0 EUR/month)

1. Push the repository to GitHub.
2. In GitHub **Settings → Secrets and variables → Actions**, add secret `DATABASE_URL` (and optional variable `MERCADONA_WAREHOUSE`, e.g. `mad1`, `vlc1`, `bcn1`). The workflow [sync-prices.yml](.github/workflows/sync-prices.yml) runs automatically every **Monday and Friday** and can also be triggered manually via `workflow_dispatch`.
3. Import the repo in [Vercel](https://vercel.com) (Hobby plan) and add `DATABASE_URL` + `APP_ACCESS_PIN` under Project Environment Variables.

## Scripts

- `pnpm dev` — Start local dev server
- `pnpm test` — Run Vitest unit tests
- `pnpm typecheck` — TypeScript check (`tsc --noEmit`)
- `pnpm lint` — ESLint check
- `pnpm build` — Production build
- `pnpm db:push` — Push Drizzle schema to Neon
- `pnpm sync [mercadona] [lidl]` — Run supermarket sync manually
