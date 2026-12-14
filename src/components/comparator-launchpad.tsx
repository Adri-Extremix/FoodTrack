"use client";

import { useMemo } from "react";
import { SUPERMARKET_META, type CategoryOption } from "./formatters";

interface EssentialAisleSpec {
  key: string;
  label: string;
  slugPrefixes: string[];
}

const ESSENTIAL_AISLES: EssentialAisleSpec[] = [
  {
    key: "produce",
    label: "Fruta y verdura",
    slugPrefixes: ["fruta-y-verdura"],
  },
  {
    key: "meat",
    label: "Carne",
    slugPrefixes: ["carne"],
  },
  {
    key: "seafood",
    label: "Pescado",
    slugPrefixes: ["pescado-y-marisco", "marisco-y-pescado"],
  },
  {
    key: "dairy",
    label: "Huevos y lácteos",
    slugPrefixes: ["lacteos-y-huevos", "huevos-leche-y-mantequilla"],
  },
  {
    key: "bakery",
    label: "Panadería",
    slugPrefixes: ["panaderia-y-desayuno", "panaderia-y-pasteleria"],
  },
  {
    key: "pantry",
    label: "Despensa",
    slugPrefixes: ["despensa", "arroz-legumbres-y-pasta"],
  },
];

function AisleIcon({ aisleKey }: { aisleKey: string }) {
  const cls =
    "h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-accent-deep";

  switch (aisleKey) {
    case "produce":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M10 6.5C10 4.5 11.8 3 14 3c0 2.2-1.5 3.5-4 3.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 6.5c-3.2 0-5.5 2.4-5.5 5.4 0 3 2.1 5.1 4.3 5.1.7 0 1-.2 1.2-.2s.5.2 1.2.2c2.2 0 4.3-2.1 4.3-5.1 0-3-2.3-5.4-5.5-5.4Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "meat":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M14.8 5.2c1.7 1.7 1.9 4.5.2 6.8-1.5 2-4 3.5-6.6 4-1.8.3-3.6-.8-4.1-2.5-.5-1.7.4-3.3 1.7-4.5 1.4-1.2 2.2-2.6 3.5-3.8 1.6-1.5 3.8-1.5 5.3 0Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="12.5"
            cy="8.5"
            r="1.5"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </svg>
      );
    case "seafood":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M16.5 10c-2.2 2.8-5.4 4-8.5 3.2L4 15l1.2-5L4 5l4 1.8c3.1-.8 6.3.4 8.5 3.2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="9.5" r="0.85" fill="currentColor" />
        </svg>
      );
    case "dairy":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M7 3.5h6l1 3v9.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V6.5l1-3Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6 6.5h8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "bakery":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M4 11.5C4 8.2 6.7 6 10 6s6 2.2 6 5.5c0 1.4-1 2.5-2.5 2.5h-7C5 14 4 12.9 4 11.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 6.3 7.5 9.5M12 6.5 11 9.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={cls}
        >
          <path
            d="M6.5 4h7a1 1 0 0 1 1 1v10a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 15V5a1 1 0 0 1 1-1Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 7.5h9M8.5 11h3"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export interface ComparatorLaunchpadProps {
  categories: CategoryOption[];
  promoTotal: number;
  frequentTotal: number;
  loadingCounts: boolean;
  onOpenPromos: () => void;
  onOpenFrequent: () => void;
  onOpenSupermarket: (supermarket: "lidl" | "mercadona") => void;
  onOpenCategory: (categoryId: number) => void;
}

export function ComparatorLaunchpad({
  categories,
  promoTotal,
  frequentTotal,
  loadingCounts,
  onOpenPromos,
  onOpenFrequent,
  onOpenSupermarket,
  onOpenCategory,
}: ComparatorLaunchpadProps) {
  const essentialAisles = useMemo(() => {
    const childCountByParent = new Map<number, number>();
    for (const cat of categories) {
      if (cat.parentId !== null) {
        childCountByParent.set(
          cat.parentId,
          (childCountByParent.get(cat.parentId) ?? 0) + cat.productCount,
        );
      }
    }

    const parentCategories = categories.filter((cat) => cat.parentId === null);

    return ESSENTIAL_AISLES.map((spec) => {
      const match = parentCategories.find((cat) =>
        spec.slugPrefixes.some((prefix) => cat.slug.startsWith(prefix)),
      );
      if (!match) return null;
      const totalCount =
        match.productCount + (childCountByParent.get(match.id) ?? 0);
      if (totalCount <= 0) return null;
      return {
        key: spec.key,
        id: match.id,
        label: spec.label,
        totalCount,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [categories]);

  return (
    <div className="space-y-4">
      <section aria-label="Accesos rápidos" className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={onOpenPromos}
          className="group flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 text-left shadow-xs transition hover:border-red-300 hover:bg-surface-hover/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:border-red-800/80 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M3.5 10.5V4.5a1 1 0 0 1 1-1h6l6 6a1.4 1.4 0 0 1 0 2l-4 4a1.4 1.4 0 0 1-2 0l-7-7Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="7.25" cy="7.25" r="1" fill="currentColor" />
              </svg>
            </span>
            <span
              aria-hidden="true"
              className="text-xs font-semibold text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-red-700 dark:group-hover:text-red-300"
            >
              →
            </span>
          </div>
          <div className="mt-3">
            <p className="text-sm font-bold text-ink">
              Ofertas activas
            </p>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-red-700 dark:text-red-300">
              {loadingCounts
                ? "Comprobando..."
                : promoTotal > 0
                  ? `${promoTotal} en promoción`
                  : "Ver promociones"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenFrequent}
          className="group flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 text-left shadow-xs transition hover:border-accent-border hover:bg-surface-hover/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent-deep">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M15.5 6.5A6 6 0 0 0 5.1 5.8L4 7m0-3v3h3M4.5 13.5a6 6 0 0 0 10.4.7L16 13m0 3v-3h-3"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span
              aria-hidden="true"
              className="text-xs font-semibold text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent-deep"
            >
              →
            </span>
          </div>
          <div className="mt-3">
            <p className="text-sm font-bold text-ink">
              Tus habituales
            </p>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-accent-deep">
              {loadingCounts
                ? "Comprobando..."
                : frequentTotal > 0
                  ? `${frequentTotal} producto${frequentTotal === 1 ? "" : "s"}`
                  : "Lo que más compráis"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenSupermarket("lidl")}
          className="group flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 text-left shadow-xs transition hover:border-blue-300 hover:bg-surface-hover/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:border-blue-800/80 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-surface-muted">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${SUPERMARKET_META.lidl.indicatorClass}`}
              />
            </span>
            <span
              aria-hidden="true"
              className="text-xs font-semibold text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-blue-700 dark:group-hover:text-blue-400"
            >
              →
            </span>
          </div>
          <div className="mt-3">
            <p className="text-sm font-bold text-ink">
              Folleto Lidl
            </p>
            <p className="mt-0.5 text-xs font-medium text-ink-muted">
              Ofertas y básicos
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenSupermarket("mercadona")}
          className="group flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 text-left shadow-xs transition hover:border-emerald-300 hover:bg-surface-hover/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:border-emerald-800/80 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-surface-muted">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${SUPERMARKET_META.mercadona.indicatorClass}`}
              />
            </span>
            <span
              aria-hidden="true"
              className="text-xs font-semibold text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700 dark:group-hover:text-emerald-400"
            >
              →
            </span>
          </div>
          <div className="mt-3">
            <p className="text-sm font-bold text-ink">
              Catálogo Mercadona
            </p>
            <p className="mt-0.5 text-xs font-medium text-ink-muted">
              Surtido completo
            </p>
          </div>
        </button>
      </section>

      {essentialAisles.length > 0 && (
        <section aria-labelledby="essential-aisles-heading" className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <h2
              id="essential-aisles-heading"
              className="text-base font-bold text-ink"
            >
              Pasillos esenciales
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {essentialAisles.map((aisle) => (
              <button
                key={aisle.key}
                type="button"
                onClick={() => onOpenCategory(aisle.id)}
                className="group flex min-h-16 cursor-pointer flex-col justify-between rounded-xl border border-line bg-surface px-3 py-2.5 text-left shadow-xs transition hover:border-line-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <AisleIcon aisleKey={aisle.key} />
                <div className="mt-2">
                  <p className="truncate text-xs font-semibold text-ink">
                    {aisle.label}
                  </p>
                  <p className="text-[11px] font-medium tabular-nums text-ink-muted">
                    {aisle.totalCount} prod.
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
