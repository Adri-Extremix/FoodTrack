"use client";

import { useEffect, useRef, useState } from "react";
import type { Supermarket } from "@/domain/types";
import { CategoryOptions } from "./category-options";
import {
  formatEuro,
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

interface RecentMove {
  product: ProductListItem;
  categoryName: string;
  previousCategoryId: number;
  timerId: ReturnType<typeof setTimeout>;
}

function InboxThumbnail({
  imageUrl,
  name,
  initials,
}: {
  imageUrl: string | null;
  name: string;
  initials: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
      {showImage && imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          onError={() => setFailedUrl(imageUrl)}
          className="h-full w-full object-contain p-0.5"
        />
      ) : (
        <span className="text-[11px] font-semibold text-slate-500">
          {initials}
        </span>
      )}
    </div>
  );
}

export function ManagementView() {
  const [uncategorized, setUncategorized] = useState<ProductListItem[]>([]);
  const [uncategorizedTotal, setUncategorizedTotal] = useState(0);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [runs, setRuns] = useState<SyncRunRow[]>([]);
  const [counts, setCounts] = useState<
    Array<{ supermarket: Supermarket; total: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [recentMove, setRecentMove] = useState<RecentMove | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const recentMoveRef = useRef<RecentMove | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([
      fetch("/api/products?uncategorized=true&limit=100"),
      fetch("/api/categories"),
      fetch("/api/sync-runs"),
    ])
      .then(async ([prodRes, catRes, syncRes]) => {
        if (!prodRes.ok || !catRes.ok || !syncRes.ok) {
          throw new Error("No se pudieron cargar los datos del catálogo");
        }
        return (await Promise.all([
          prodRes.json(),
          catRes.json(),
          syncRes.json(),
        ])) as [
          { items?: ProductListItem[]; total?: number },
          { items?: CategoryOption[] },
          {
            runs?: SyncRunRow[];
            counts?: Array<{ supermarket: Supermarket; total: number }>;
          },
        ];
      })
      .then(([prodData, catData, syncData]) => {
        if (cancelled) return;
        const items = prodData.items ?? [];
        setUncategorized(items);
        setUncategorizedTotal(prodData.total ?? items.length);
        setCategories((catData.items ?? []).filter((c) => c.slug !== "otros"));
        setRuns(syncData.runs ?? []);
        setCounts(syncData.counts ?? []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo conectar con el servidor",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (recentMoveRef.current) {
        clearTimeout(recentMoveRef.current.timerId);
      }
    };
  }, [reloadTick]);

  async function assignCategory(product: ProductListItem, categoryId: number) {
    if (busyIds[product.id]) return;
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
      setUncategorized((prev) => prev.filter((p) => p.id !== product.id));
      setUncategorizedTotal((prev) => Math.max(0, prev - 1));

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
      setUncategorized((prev) => [active.product, ...prev]);
      setUncategorizedTotal((prev) => prev + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo deshacer el cambio de categoría.",
      );
    }
  }

  const noCatalogYet = !loading && counts.length === 0 && runs.length === 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-bold text-slate-900">
          Gestión del catálogo
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Clasifica productos pendientes y consulta las actualizaciones
          automáticas (lunes y viernes).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((v) => v + 1)}
            className="min-h-10 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 transition hover:bg-amber-100 sm:min-h-9"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <section
          aria-hidden="true"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
              <div className="mt-2 h-7 w-16 animate-pulse rounded bg-slate-100" />
              <div className="mt-1 h-3 w-24 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </section>
      ) : (
        counts.length > 0 && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {counts.map((c) => {
              const meta = SUPERMARKET_META[c.supermarket];
              return (
                <div
                  key={c.supermarket}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
                    {c.total}
                  </p>
                  <p className="text-xs text-slate-500">productos activos</p>
                </div>
              );
            })}
          </section>
        )
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Bandeja &ldquo;Sin clasificar (Otros)&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Al mover un producto se conservará en futuras actualizaciones
              automáticas.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-700">
            {loading ? "…" : uncategorizedTotal}
          </span>
        </div>

        {loading ? (
          <div aria-hidden="true" className="divide-y divide-slate-100">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-slate-100" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-44 animate-pulse rounded bg-slate-100" />
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
                <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100 sm:w-56" />
              </div>
            ))}
          </div>
        ) : noCatalogYet ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Aún no hay productos sincronizados en el catálogo.
          </p>
        ) : uncategorized.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Todo clasificado. No hay productos pendientes en &ldquo;Otros&rdquo;.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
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
                        imageUrl={product.imageUrl}
                        name={product.name}
                        initials={meta.label.slice(0, 2).toUpperCase()}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-xs font-medium tabular-nums text-slate-700">
                            {formatEuro(product.effectivePrice)}
                          </span>
                          {product.packagingText && (
                            <span className="text-xs text-slate-500">
                              · {product.packagingText}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-medium text-slate-900">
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
                                className="text-[11px] text-slate-500"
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

                    <select
                      aria-label={`Mover ${product.name} a categoría`}
                      disabled={isBusy}
                      defaultValue=""
                      onChange={(e) => {
                        const id = Number.parseInt(e.target.value, 10);
                        if (Number.isInteger(id)) {
                          void assignCategory(product, id);
                        }
                      }}
                      className="min-h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 disabled:opacity-50 sm:min-h-9 sm:w-60"
                    >
                      <option value="" disabled>
                        {isBusy ? "Guardando..." : "Mover a categoría..."}
                      </option>
                      <CategoryOptions categories={categories} />
                    </select>
                  </li>
                );
              })}
            </ul>

            {uncategorizedTotal > uncategorized.length && (
              <p className="mt-3 border-t border-slate-100 pt-3 text-center text-xs text-slate-500">
                Mostrando los primeros {uncategorized.length} de{" "}
                {uncategorizedTotal} productos pendientes.
              </p>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="mb-3 text-base font-bold text-slate-900">
          Últimas actualizaciones automáticas
        </h2>

        {loading ? (
          <div aria-hidden="true" className="space-y-3">
            {Array.from({ length: 2 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3"
              >
                <div className="flex items-center gap-2">
                  <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
                  <div className="h-5 w-16 animate-pulse rounded-full bg-slate-100" />
                </div>
                <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : runs.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Aún no se ha ejecutado ninguna actualización automática.
          </p>
        ) : (
          <>
            {/* Mobile stacked cards — avoids horizontal table scrolling on 390px */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {runs.map((run) => {
                const meta = SUPERMARKET_META[run.supermarket];
                return (
                  <li key={run.id} className="space-y-1.5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            run.status === "success"
                              ? "bg-emerald-100 text-emerald-800"
                              : run.status === "failed"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {SYNC_STATUS_LABEL[run.status]}
                        </span>
                      </div>
                      <span className="tabular-nums text-slate-500">
                        {new Date(run.startedAt).toLocaleString("es-ES")}
                      </span>
                    </div>
                    <p className="tabular-nums text-slate-600">
                      {run.itemsProcessed} revisados · {run.itemsCreated} nuevos
                      · {run.itemsUpdated} actualizados
                    </p>
                    {run.errorMessage && (
                      <details className="text-[11px] text-red-600">
                        <summary className="cursor-pointer font-medium">
                          Ver detalle del error
                        </summary>
                        <p className="mt-1 break-words text-red-700">
                          {run.errorMessage}
                        </p>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Supermercado</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2 pr-3">
                      Revisados / Nuevos / Actualizados
                    </th>
                    <th className="py-2">Inicio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {runs.map((run) => {
                    const meta = SUPERMARKET_META[run.supermarket];
                    return (
                      <tr key={run.id}>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              run.status === "success"
                                ? "bg-emerald-100 text-emerald-800"
                                : run.status === "failed"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {SYNC_STATUS_LABEL[run.status]}
                          </span>
                          {run.errorMessage && (
                            <details className="mt-1 max-w-xs text-[11px] text-red-600">
                              <summary className="cursor-pointer font-medium">
                                Ver detalle del error
                              </summary>
                              <p className="mt-1 break-words text-red-700">
                                {run.errorMessage}
                              </p>
                            </details>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                          {run.itemsProcessed} / {run.itemsCreated} /{" "}
                          {run.itemsUpdated}
                        </td>
                        <td className="py-2.5 tabular-nums text-slate-500">
                          {new Date(run.startedAt).toLocaleString("es-ES")}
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
        <div className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 space-y-2 sm:right-6 sm:bottom-6 sm:left-auto sm:w-full sm:max-w-md">
          {recentMove && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white shadow-md"
            >
              <span className="truncate">
                Movido{" "}
                <strong className="font-semibold">
                  {recentMove.product.name}
                </strong>{" "}
                a {recentMove.categoryName}
              </span>
              <button
                type="button"
                onClick={() => void undoMove()}
                className="min-h-9 shrink-0 cursor-pointer rounded-lg bg-white/15 px-3 py-1.5 font-semibold text-white transition hover:bg-white/25"
              >
                Deshacer
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 shadow-md"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="min-h-9 shrink-0 cursor-pointer rounded-lg px-2 py-1 font-semibold underline underline-offset-2"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
