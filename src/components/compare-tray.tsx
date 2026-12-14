"use client";

import { MAX_COMPARE_PRODUCTS, MIN_COMPARE_PRODUCTS } from "@/domain/comparison";
import type { CompareSelectionItem } from "./compare-selection";
import { formatUnitPrice, SUPERMARKET_META } from "./formatters";

interface CompareTrayProps {
  items: CompareSelectionItem[];
  onRemove: (productId: string) => void;
  onClear: () => void;
  onOpenCompare: () => void;
}

export function CompareTray({
  items,
  onRemove,
  onClear,
  onOpenCompare,
}: CompareTrayProps) {
  if (items.length === 0) {
    return null;
  }

  const canCompare = items.length >= MIN_COMPARE_PRODUCTS;

  return (
    <aside
      aria-label="Productos seleccionados para comparar"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-5xl sm:inset-x-4 sm:bottom-5"
    >
      <div className="rounded-2xl border border-line-strong bg-surface px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="shrink-0 rounded-lg bg-accent-soft px-2 py-1 text-[11px] font-semibold tabular-nums text-accent-deep">
              {items.length}/{MAX_COMPARE_PRODUCTS}
            </span>

            {items.map((item) => {
              const meta = SUPERMARKET_META[item.supermarket];
              const unitLabel = formatUnitPrice(item.unitPrice, item.unitType);
              return (
                <div
                  key={item.id}
                  className="inline-flex max-w-[11rem] shrink-0 items-center gap-1.5 rounded-xl bg-surface-recessed py-1 pr-1 pl-2.5 text-xs text-ink sm:max-w-[13.5rem]"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${meta.indicatorClass}`}
                    title={meta.label}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-medium leading-tight">
                      {item.name}
                    </p>
                    {unitLabel && (
                      <p className="hidden truncate text-[11px] tabular-nums text-ink-muted sm:block">
                        {unitLabel}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Quitar ${item.name} de la comparativa`}
                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-hover hover:text-ink"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      className="h-3.5 w-3.5"
                    >
                      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                    </svg>
                  </button>
                </div>
              );
            })}

            {!canCompare && (
              <span className="shrink-0 text-xs text-ink-muted">
                Añade 1 más para comparar
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line-hairline pt-2 sm:border-t-0 sm:pt-0">
            <button
              type="button"
              onClick={onClear}
              className="min-h-10 cursor-pointer rounded-xl px-2.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-9"
            >
              Vaciar
            </button>

            <button
              type="button"
              disabled={!canCompare}
              onClick={onOpenCompare}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold tabular-nums text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <rect x="2" y="3" width="4.5" height="10" rx="1" />
                <rect x="9.5" y="3" width="4.5" height="10" rx="1" />
              </svg>
              <span>Comparar ({items.length})</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
