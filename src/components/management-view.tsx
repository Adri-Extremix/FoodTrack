"use client";

import { useEffect, useRef, useState } from "react";
import type { Supermarket } from "@/domain/types";
import { prefetchZoomImage } from "@/lib/product-image";
import { CategoryCombobox } from "./category-combobox";
import { ProductImageLightbox } from "./product-image-lightbox";
import { SupermarketMark } from "./supermarket-mark";
import { ErrorToast, ToastStack, UndoToast } from "./toast";
import {
  formatDuration,
  formatEuro,
  formatShortDateTime,
  SUPERMARKET_META,
  type CategoryOption,
  type ProductListItem,
} from "./formatters";

interface SyncRunRow {
  id: number;
  supermarket: Supermarket;
  status: "running" | "success" | "failed";
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

const SYNC_STATUS_LABEL: Record<SyncRunRow["status"], string> = {
  success: "Correcto",
  failed: "Error",
  running: "En curso",
};

const INBOX_PAGE_SIZE = 50;
const STALE_SYNC_MS = 4 * 24 * 60 * 60 * 1000;

interface RecentMove {
  product: ProductListItem;
  categoryName: string;
  previousCategoryId: number;
  timerId: ReturnType<typeof setTimeout>;
}

function InboxThumbnail({
  product,
  initials,
}: {
  product: ProductListItem;
  initials: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const showImage = Boolean(product.imageUrl) && failedUrl !== product.imageUrl;

  if (showImage && product.imageUrl) {
    return (
      <>
        <button
          ref={buttonRef}
          type="button"
          onPointerDown={() => {
            if (product.imageUrl) prefetchZoomImage(product.imageUrl);
          }}
          onClick={() => setLightboxOpen(true)}
          aria-label={`Ampliar imagen de ${product.name}`}
          className="flex h-10 w-10 shrink-0 cursor-zoom-in items-center justify-center overflow-hidden rounded-lg border border-line-hairline bg-packshot-stage transition hover:border-line-strong dark:border-line-strong"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={product.imageUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedUrl(product.imageUrl)}
            className="h-full w-full object-contain p-0.5 dark:mix-blend-multiply"
          />
        </button>
        {lightboxOpen && (
          <ProductImageLightbox
            imageUrl={product.imageUrl}
            name={product.name}
            supermarket={product.supermarket}
            packagingText={product.packagingText}
            effectivePrice={product.effectivePrice}
            regularPrice={product.regularPrice}
            isPromo={product.isPromo}
            productUrl={product.productUrl}
            onClose={() => {
              setLightboxOpen(false);
              requestAnimationFrame(() => {
                buttonRef.current?.focus();
              });
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-hairline bg-surface-recessed">
      <span
        aria-hidden="true"
        className="text-[11px] font-semibold text-ink-muted"
      >
        {initials}
      </span>
    </div>
  );
}

export function ManagementView() {
  const [uncategorized, setUncategorized] = useState<ProductListItem[]>([]);
  const [uncategorizedTotal, setUncategorizedTotal] = useState(0);
  const [inboxQuery, setInboxQuery] = useState("");
  const [debouncedInboxQuery, setDebouncedInboxQuery] = useState("");
  const [inboxStore, setInboxStore] = useState<"" | "mercadona" | "lidl">("");
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [runs, setRuns] = useState<SyncRunRow[]>([]);
  const [counts, setCounts] = useState<
    Array<{ supermarket: Supermarket; total: number }>
  >([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [recentMove, setRecentMove] = useState<RecentMove | null>(null);
  const [overviewReloadTick, setOverviewReloadTick] = useState(0);
  const [inboxReloadTick, setInboxReloadTick] = useState(0);

  const recentMoveRef = useRef<RecentMove | null>(null);
  const inboxHeadingRef = useRef<HTMLHeadingElement>(null);

  // Clean up undo toast timer ONLY on component unmount (not on filter changes)
  useEffect(() => {
    return () => {
      if (recentMoveRef.current) {
        clearTimeout(recentMoveRef.current.timerId);
      }
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedInboxQuery(inboxQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [inboxQuery]);

  // Independent fetch for summary counts, sync history, and categories
  useEffect(() => {
    let cancelled = false;
    setOverviewLoading(true);

    fetch("/api/sync-runs")
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("No se pudo cargar el estado de sincronizaciones");
        }
        return (await res.json()) as {
          runs?: SyncRunRow[];
          counts?: Array<{ supermarket: Supermarket; total: number }>;
        };
      })
      .then((syncData) => {
        if (cancelled) return;
        setRuns(syncData.runs ?? []);
        setCounts(syncData.counts ?? []);
        setOverviewError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setOverviewError(
          err instanceof Error
            ? err.message
            : "No se pudo conectar con el servidor",
        );
      })
      .finally(() => {
        if (!cancelled) setOverviewLoading(false);
      });

    fetch("/api/categories")
      .then(async (res) => {
        if (!res.ok) throw new Error("No se cargaron las categorías");
        return (await res.json()) as { items?: CategoryOption[] };
      })
      .then((catData) => {
        if (cancelled) return;
        setCategories((catData.items ?? []).filter((c) => c.slug !== "otros"));
        setCategoriesError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setCategoriesError(
          err instanceof Error
            ? err.message
            : "No se cargaron las categorías",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [overviewReloadTick]);

  // Independent server-backed fetch for the uncategorized inbox (supports store + q)
  useEffect(() => {
    const controller = new AbortController();
    setInboxLoading(true);

    const params = new URLSearchParams({
      uncategorized: "true",
      limit: String(INBOX_PAGE_SIZE),
      offset: "0",
    });
    if (inboxStore) params.set("supermarket", inboxStore);
    if (debouncedInboxQuery) params.set("q", debouncedInboxQuery);

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("No se pudo cargar la bandeja sin clasificar");
        }
        return (await res.json()) as {
          items?: ProductListItem[];
          total?: number;
        };
      })
      .then((prodData) => {
        const items = prodData.items ?? [];
        setUncategorized(items);
        setUncategorizedTotal(prodData.total ?? items.length);
        setInboxError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setInboxError(
          err instanceof Error
            ? err.message
            : "No se pudo cargar la bandeja sin clasificar",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setInboxLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [inboxStore, debouncedInboxQuery, inboxReloadTick]);

  async function loadMoreInbox() {
    if (loadingMore || inboxLoading || uncategorized.length >= uncategorizedTotal)
      return;
    setLoadingMore(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({
        uncategorized: "true",
        limit: String(INBOX_PAGE_SIZE),
        offset: String(uncategorized.length),
      });
      if (inboxStore) params.set("supermarket", inboxStore);
      if (debouncedInboxQuery) params.set("q", debouncedInboxQuery);

      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) {
        throw new Error("No se pudieron cargar más productos pendientes.");
      }
      const data = (await res.json()) as {
        items?: ProductListItem[];
        total?: number;
      };
      const batch = data.items ?? [];
      setUncategorized((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...batch.filter((p) => !seen.has(p.id))];
      });
      if (typeof data.total === "number") {
        setUncategorizedTotal(data.total);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar más productos pendientes.",
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function assignCategory(
    product: ProductListItem,
    categoryId: number | null,
  ) {
    if (categoryId === null || busyIds[product.id]) return;
    setBusyIds((prev) => ({ ...prev, [product.id]: true }));
    setActionError(null);

    try {
      const res = await fetch(`/api/products/${product.id}/category`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId }),
      });
      if (!res.ok) {
        throw new Error("No se pudo mover el producto. Inténtalo de nuevo.");
      }

      const targetCategory = categories.find((c) => c.id === categoryId);
      const currentIndex = uncategorized.findIndex((p) => p.id === product.id);
      const nextProduct =
        currentIndex >= 0
          ? (uncategorized[currentIndex + 1] ??
            uncategorized[currentIndex - 1] ??
            null)
          : null;

      setUncategorized((prev) => prev.filter((p) => p.id !== product.id));
      setUncategorizedTotal((prev) => Math.max(0, prev - 1));

      requestAnimationFrame(() => {
        if (nextProduct) {
          document.getElementById(`inbox-cat-${nextProduct.id}`)?.focus();
        } else {
          inboxHeadingRef.current?.focus();
        }
      });

      if (recentMoveRef.current) {
        clearTimeout(recentMoveRef.current.timerId);
      }
      const move: RecentMove = {
        product,
        categoryName: targetCategory?.name ?? "categoría seleccionada",
        previousCategoryId: product.categoryId,
        timerId: setTimeout(() => {
          recentMoveRef.current = null;
          setRecentMove(null);
        }, 6000),
      };
      recentMoveRef.current = move;
      setRecentMove(move);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo mover el producto. Comprueba tu conexión.",
      );
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }
  }

  async function undoMove() {
    const active = recentMoveRef.current;
    if (!active) return;
    clearTimeout(active.timerId);
    recentMoveRef.current = null;
    setRecentMove(null);
    setActionError(null);

    try {
      const res = await fetch(`/api/products/${active.product.id}/category`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: active.previousCategoryId }),
      });
      if (!res.ok) {
        throw new Error("No se pudo deshacer el cambio de categoría.");
      }
      setInboxReloadTick((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo deshacer el cambio de categoría.",
      );
    }
  }

  // Surface top-level health warning when any store's latest run failed or is >4 days old
  const syncWarnings: string[] = [];
  if (!overviewLoading && runs.length > 0) {
    const latestByStore = new Map<Supermarket, SyncRunRow>();
    const latestSuccessByStore = new Map<Supermarket, SyncRunRow>();
    for (const run of runs) {
      if (!latestByStore.has(run.supermarket)) {
        latestByStore.set(run.supermarket, run);
      }
      if (run.status === "success" && !latestSuccessByStore.has(run.supermarket)) {
        latestSuccessByStore.set(run.supermarket, run);
      }
    }
    const nowMs = Date.now();
    for (const [market, latest] of latestByStore.entries()) {
      const label = SUPERMARKET_META[market].label;
      if (latest.status === "failed") {
        syncWarnings.push(`La última actualización de ${label} falló.`);
      } else {
        const lastOk = latestSuccessByStore.get(market);
        if (lastOk && nowMs - new Date(lastOk.startedAt).getTime() > STALE_SYNC_MS) {
          syncWarnings.push(
            `Los precios de ${label} llevan más de 4 días sin actualizarse.`,
          );
        }
      }
    }
  }

  const noCatalogYet = !overviewLoading && counts.length === 0 && runs.length === 0;
  const summaryColsClass =
    counts.length > 2 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-bold text-ink">
          Gestión del catálogo
        </h1>
        <p className="mt-0.5 text-xs text-ink-muted">
          Clasifica productos pendientes y consulta las actualizaciones
          automáticas (lunes y viernes).
        </p>
      </div>

      {overviewError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-200"
        >
          <span>{overviewError}</span>
          <button
            type="button"
            onClick={() => setOverviewReloadTick((v) => v + 1)}
            className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100 dark:hover:bg-amber-900 sm:min-h-9"
          >
            Reintentar
          </button>
        </div>
      )}

      {overviewLoading ? (
        <section aria-hidden="true" className="grid grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-line bg-surface p-4 shadow-xs"
            >
              <div className="h-5 w-20 animate-pulse rounded-full bg-surface-muted" />
              <div className="mt-2 h-7 w-16 animate-pulse rounded bg-surface-muted" />
              <div className="mt-1 h-3 w-24 animate-pulse rounded bg-surface-muted" />
            </div>
          ))}
        </section>
      ) : (
        counts.length > 0 && (
          <section className={`grid gap-3 ${summaryColsClass}`}>
            {counts.map((c) => (
              <div
                key={c.supermarket}
                className="rounded-2xl border border-line bg-surface p-4 shadow-xs"
              >
                <SupermarketMark supermarket={c.supermarket} variant="heading" />
                <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                  {c.total}
                </p>
                <p className="text-xs text-ink-muted">
                  productos activos
                </p>
              </div>
            ))}
          </section>
        )
      )}

      {syncWarnings.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-200"
        >
          <div>
            <p className="font-semibold">Aviso de actualización del catálogo</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {syncWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <p className="mt-1.5 text-[11px] text-amber-800 dark:text-amber-300">
              Las actualizaciones automáticas se reintentan cada lunes y
              viernes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOverviewReloadTick((v) => v + 1)}
            className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100 dark:hover:bg-amber-900 sm:min-h-9"
          >
            Comprobar de nuevo
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2
              ref={inboxHeadingRef}
              tabIndex={-1}
              className="text-base font-bold text-ink focus:outline-none"
            >
              Bandeja &ldquo;Sin clasificar (Otros)&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Al mover un producto se conservará en futuras actualizaciones
              automáticas.
            </p>
          </div>
          <span
            aria-label={
              inboxLoading
                ? "Cargando productos sin clasificar"
                : `${uncategorizedTotal} productos sin clasificar`
            }
            className="shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-secondary"
          >
            {inboxLoading ? "…" : uncategorizedTotal}
          </span>
        </div>

        {!noCatalogYet && (
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <input
                type="text"
                inputMode="search"
                aria-label="Filtrar productos sin clasificar"
                value={inboxQuery}
                onChange={(e) => setInboxQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && inboxQuery) {
                    e.preventDefault();
                    setInboxQuery("");
                  }
                }}
                placeholder="Buscar en bandeja..."
                className="min-h-11 w-full rounded-xl border border-line-strong bg-surface-recessed py-1.5 pr-9 pl-3 text-xs text-ink placeholder:text-ink-muted focus:border-line-focus focus:bg-surface dark:focus:bg-surface-recessed sm:min-h-9"
              />
              {inboxQuery && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda en bandeja"
                  onClick={() => setInboxQuery("")}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold text-ink-muted transition hover:bg-surface-hover hover:text-ink"
                >
                  ×
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Filtrar bandeja por supermercado"
              className="inline-flex items-center gap-1 rounded-full bg-surface-muted p-0.5"
            >
              {(
                [
                  { value: "", label: "Todos" },
                  { value: "mercadona", label: "Mercadona" },
                  { value: "lidl", label: "Lidl" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  aria-pressed={inboxStore === opt.value}
                  onClick={() => setInboxStore(opt.value)}
                  className={`min-h-9 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition sm:min-h-7 ${
                    inboxStore === opt.value
                      ? "bg-control-primary text-control-primary-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {inboxError && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-200"
          >
            <span>{inboxError}</span>
            <button
              type="button"
              onClick={() => setInboxReloadTick((v) => v + 1)}
              className="cursor-pointer font-semibold underline underline-offset-2"
            >
              Reintentar
            </button>
          </div>
        )}

        {inboxLoading ? (
          <div
            aria-hidden="true"
            className="divide-y divide-line-hairline"
          >
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-44 animate-pulse rounded bg-surface-muted" />
                    <div className="h-3 w-24 animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
                <div className="h-9 w-full animate-pulse rounded-xl bg-surface-muted sm:w-56" />
              </div>
            ))}
          </div>
        ) : noCatalogYet ? (
          <p className="py-4 text-center text-xs text-ink-muted">
            Aún no hay productos sincronizados en el catálogo.
          </p>
        ) : uncategorized.length === 0 ? (
          <p className="py-4 text-center text-xs text-ink-muted">
            {debouncedInboxQuery || inboxStore
              ? "Ningún producto pendiente coincide con este filtro."
              : "Todo clasificado. No hay productos pendientes en “Otros”."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-line-hairline">
              {uncategorized.map((product) => {
                const meta = SUPERMARKET_META[product.supermarket];
                const isBusy = Boolean(busyIds[product.id]);
                return (
                  <li
                    key={product.id}
                    className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <InboxThumbnail
                        product={product}
                        initials={meta.label.slice(0, 2).toUpperCase()}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SupermarketMark supermarket={product.supermarket} />
                          <span className="text-xs font-medium tabular-nums text-ink-secondary">
                            {formatEuro(product.effectivePrice)}
                          </span>
                          {product.packagingText && (
                            <span className="text-xs text-ink-muted">
                              · {product.packagingText}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-medium text-ink">
                          {product.productUrl ? (
                            <a
                              href={product.productUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-baseline gap-1 hover:underline"
                            >
                              <span>{product.name}</span>
                              <span
                                aria-hidden="true"
                                className="text-[11px] text-ink-muted"
                              >
                                ↗
                              </span>
                              <span className="sr-only">
                                {" "}
                                (abre en una nueva pestaña)
                              </span>
                            </a>
                          ) : (
                            product.name
                          )}
                        </p>
                      </div>
                    </div>

                    <CategoryCombobox
                      triggerId={`inbox-cat-${product.id}`}
                      categories={categories}
                      value={null}
                      onChange={(id) => void assignCategory(product, id)}
                      placeholder={
                        isBusy ? "Guardando..." : "Mover a categoría..."
                      }
                      ariaLabel={`Mover ${product.name} a categoría`}
                      disabled={isBusy}
                      error={categoriesError}
                      onRetryLoad={() => setOverviewReloadTick((v) => v + 1)}
                      className="shrink-0 sm:w-60"
                    />
                  </li>
                );
              })}
            </ul>

            {uncategorizedTotal > uncategorized.length && (
              <div className="mt-3 flex justify-center border-t border-line-hairline pt-3">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadMoreInbox()}
                  className="min-h-11 cursor-pointer rounded-xl border border-line-strong bg-surface px-4 py-2 text-xs font-semibold tabular-nums text-ink-secondary transition hover:bg-surface-hover disabled:opacity-50 sm:min-h-9"
                >
                  {loadingMore
                    ? "Cargando..."
                    : `Cargar más (${uncategorizedTotal - uncategorized.length} restantes)`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
        <h2 className="mb-3 text-base font-bold text-ink">
          Últimas actualizaciones automáticas
        </h2>

        {overviewLoading ? (
          <div aria-hidden="true" className="space-y-3">
            {Array.from({ length: 2 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-4 rounded-xl border border-line-hairline p-3"
              >
                <div className="flex items-center gap-2">
                  <div className="h-5 w-20 animate-pulse rounded-full bg-surface-muted" />
                  <div className="h-5 w-16 animate-pulse rounded-full bg-surface-muted" />
                </div>
                <div className="h-4 w-32 animate-pulse rounded bg-surface-muted" />
              </div>
            ))}
          </div>
        ) : runs.length === 0 ? (
          <p className="py-4 text-center text-xs text-ink-muted">
            Aún no se ha ejecutado ninguna actualización automática.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-line-hairline sm:hidden">
              {runs.map((run) => {
                const duration = formatDuration(run.startedAt, run.finishedAt);
                return (
                  <li key={run.id} className="space-y-1.5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <SupermarketMark supermarket={run.supermarket} />
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            run.status === "success"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"
                              : run.status === "failed"
                                ? "bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                          }`}
                        >
                          {SYNC_STATUS_LABEL[run.status]}
                        </span>
                      </div>
                      <span className="tabular-nums text-ink-muted">
                        {formatShortDateTime(run.startedAt)}
                        {duration ? ` · ${duration}` : ""}
                      </span>
                    </div>
                    <p className="tabular-nums text-ink-secondary">
                      {run.itemsProcessed} revisados · {run.itemsCreated} nuevos
                      · {run.itemsUpdated} actualizados
                    </p>
                    {run.errorMessage && (
                      <details className="text-[11px] text-red-600 dark:text-red-400">
                        <summary className="cursor-pointer font-medium">
                          Ver detalle del error
                        </summary>
                        <p className="mt-1 break-words text-red-700 dark:text-red-300">
                          {run.errorMessage}
                        </p>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">
                  Últimas actualizaciones automáticas
                </caption>
                <thead className="border-b border-line text-ink-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3">Supermercado</th>
                    <th scope="col" className="py-2 pr-3">Estado</th>
                    <th scope="col" className="py-2 pr-3 text-right">Revisados</th>
                    <th scope="col" className="py-2 pr-3 text-right">Nuevos</th>
                    <th scope="col" className="py-2 pr-3 text-right">Actualizados</th>
                    <th scope="col" className="py-2 text-right">Fecha y duración</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-hairline">
                  {runs.map((run) => {
                    const duration = formatDuration(
                      run.startedAt,
                      run.finishedAt,
                    );
                    return (
                      <tr key={run.id}>
                        <td className="py-2.5 pr-3">
                          <SupermarketMark supermarket={run.supermarket} />
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              run.status === "success"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300"
                                : run.status === "failed"
                                  ? "bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                            }`}
                          >
                            {SYNC_STATUS_LABEL[run.status]}
                          </span>
                          {run.errorMessage && (
                            <details className="mt-1 max-w-xs text-[11px] text-red-600 dark:text-red-400">
                              <summary className="cursor-pointer font-medium">
                                Ver detalle del error
                              </summary>
                              <p className="mt-1 break-words text-red-700 dark:text-red-300">
                                {run.errorMessage}
                              </p>
                            </details>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-ink-secondary">
                          {run.itemsProcessed}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-ink-secondary">
                          {run.itemsCreated}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-ink-secondary">
                          {run.itemsUpdated}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-ink-muted">
                          {formatShortDateTime(run.startedAt)}
                          {duration ? ` · ${duration}` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {(recentMove || actionError) && (
        <ToastStack>
          {recentMove && (
            <UndoToast onUndo={() => void undoMove()}>
              Movido{" "}
              <strong className="font-semibold">
                {recentMove.product.name}
              </strong>{" "}
              a {recentMove.categoryName}
            </UndoToast>
          )}

          {actionError && (
            <ErrorToast
              message={actionError}
              onDismiss={() => setActionError(null)}
            />
          )}
        </ToastStack>
      )}
    </div>
  );
}
