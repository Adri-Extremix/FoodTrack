"use client";

import { useEffect, useState } from "react";
import type { Supermarket } from "@/domain/types";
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

export function ManagementView() {
  const [uncategorized, setUncategorized] = useState<ProductListItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [runs, setRuns] = useState<SyncRunRow[]>([]);
  const [counts, setCounts] = useState<Array<{ supermarket: Supermarket; total: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/products?uncategorized=true&limit=100"),
      fetch("/api/categories"),
      fetch("/api/sync-runs"),
    ])
      .then(async ([prodRes, catRes, syncRes]) => {
        if (!prodRes.ok || !catRes.ok || !syncRes.ok) {
          throw new Error("No se pudo conectar con la base de datos");
        }
        return (await Promise.all([
          prodRes.json(),
          catRes.json(),
          syncRes.json(),
        ])) as [
          { items?: ProductListItem[] },
          { items?: CategoryOption[] },
          {
            runs?: SyncRunRow[];
            counts?: Array<{ supermarket: Supermarket; total: number }>;
          },
        ];
      })
      .then(([prodData, catData, syncData]) => {
        if (cancelled) return;
        setUncategorized(prodData.items ?? []);
        setCategories((catData.items ?? []).filter((c) => c.slug !== "otros"));
        setRuns(syncData.runs ?? []);
        setCounts(syncData.counts ?? []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Error desconocido");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function assignCategory(productId: string, categoryId: number) {
    const res = await fetch(`/api/products/${productId}/category`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId }),
    });
    if (res.ok) {
      setUncategorized((prev) => prev.filter((p) => p.id !== productId));
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          {error}
        </div>
      )}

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
              <p className="mt-2 text-2xl font-bold text-slate-900">{c.total}</p>
              <p className="text-xs text-slate-500">productos activos</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Bandeja &ldquo;Sin clasificar (Otros)&rdquo;
            </h2>
            <p className="text-xs text-slate-500">
              Al mover un producto queda bloqueado como manual y el cron no lo sobrescribe.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {uncategorized.length}
          </span>
        </div>

        {!loading && uncategorized.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Todo clasificado. No hay productos pendientes en &ldquo;Otros&rdquo;.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {uncategorized.map((product) => {
              const meta = SUPERMARKET_META[product.supermarket];
              return (
                <li
                  key={product.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <span
                      className={`mr-2 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {product.name}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      {formatEuro(product.effectivePrice)}
                    </span>
                  </div>

                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const id = Number.parseInt(e.target.value, 10);
                      if (Number.isInteger(id)) {
                        void assignCategory(product.id, id);
                      }
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 sm:w-60"
                  >
                    <option value="" disabled>
                      Mover a categoría...
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="mb-3 text-base font-bold text-slate-900">
          Últimas sincronizaciones del cron
        </h2>

        {runs.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            Aún no se ha ejecutado ninguna sincronización.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Supermercado</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 pr-3">Leídos / Nuevos / Act.</th>
                  <th className="py-2">Inicio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td className="py-2 pr-3 font-medium capitalize">
                      {run.supermarket}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          run.status === "success"
                            ? "bg-emerald-100 text-emerald-800"
                            : run.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {run.status}
                      </span>
                      {run.errorMessage && (
                        <p className="mt-1 max-w-xs truncate text-[11px] text-red-600">
                          {run.errorMessage}
                        </p>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">
                      {run.itemsProcessed} / +{run.itemsCreated} / ~{run.itemsUpdated}
                    </td>
                    <td className="py-2 text-slate-500">
                      {new Date(run.startedAt).toLocaleString("es-ES")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
