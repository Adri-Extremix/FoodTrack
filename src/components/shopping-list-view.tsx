"use client";

import { useCallback, useEffect, useState } from "react";
import type { Supermarket, UnitType } from "@/domain/types";
import { formatEuro, formatUnitPrice, SUPERMARKET_META } from "./formatters";

interface ShoppingItem {
  id: string;
  productId: string;
  checked: boolean;
  notes: string | null;
  supermarket: Supermarket;
  name: string;
  imageUrl: string | null;
  packagingText: string | null;
  unitType: UnitType | null;
  categoryName: string;
  effectivePrice: number | null;
  isPromo: boolean;
  isEstimated: boolean;
  unitPrice: number | null;
}

export function ShoppingListView() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [subtotals, setSubtotals] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const refreshList = useCallback(async () => {
    try {
      const res = await fetch("/api/shopping-list");
      const data = (await res.json()) as {
        items?: ShoppingItem[];
        subtotals?: Record<string, number>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Error cargando la lista");
      }
      setItems(data.items ?? []);
      setSubtotals(data.subtotals ?? {});
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/shopping-list")
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: ShoppingItem[];
          subtotals?: Record<string, number>;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? "Error cargando la lista");
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setItems(data.items ?? []);
        setSubtotals(data.subtotals ?? {});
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

  async function toggleChecked(item: ShoppingItem) {
    const nextChecked = !item.checked;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, checked: nextChecked } : i)),
    );
    await fetch(`/api/shopping-list/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checked: nextChecked }),
    });
  }

  async function saveNote(item: ShoppingItem) {
    const note = draftNotes[item.id] ?? item.notes ?? "";
    const res = await fetch(`/api/shopping-list/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: note }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, notes: note.trim() || null } : i,
        ),
      );
    }
  }

  async function removeItem(id: string) {
    const res = await fetch(`/api/shopping-list/${id}`, { method: "DELETE" });
    if (res.ok) {
      await refreshList();
    }
  }

  async function clearChecked() {
    const res = await fetch("/api/shopping-list?checkedOnly=true", {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshList();
    }
  }

  const checkedCount = items.filter((i) => i.checked).length;
  const grandTotal = Object.values(subtotals).reduce((sum, v) => sum + v, 0);

  const grouped = items.reduce<Record<string, ShoppingItem[]>>((acc, item) => {
    (acc[item.supermarket] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Lista de la compra</h1>
          <p className="text-xs text-slate-500">
            Total estimado:{" "}
            <span className="font-semibold text-slate-900">
              {formatEuro(grandTotal)}
            </span>{" "}
            · {items.length} producto{items.length === 1 ? "" : "s"}
          </p>
        </div>

        {checkedCount > 0 && (
          <button
            type="button"
            onClick={() => void clearChecked()}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Limpiar tachados ({checkedCount})
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          {error}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Tu lista está vacía. Añade productos desde el Comparador.
        </div>
      )}

      {Object.entries(grouped).map(([marketKey, groupItems]) => {
        const market = marketKey as Supermarket;
        const meta = SUPERMARKET_META[market];

        return (
          <section
            key={market}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <span className="text-xs font-semibold text-slate-700">
                Subtotal: {formatEuro(subtotals[market] ?? 0)}
              </span>
            </div>

            <ul className="divide-y divide-slate-100">
              {groupItems.map((item) => {
                const unitLabel = formatUnitPrice(item.unitPrice, item.unitType);
                const noteValue = draftNotes[item.id] ?? item.notes ?? "";

                return (
                  <li
                    key={item.id}
                    className={`flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between ${
                      item.checked ? "bg-slate-50/70 opacity-65" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => void toggleChecked(item)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 accent-emerald-600"
                      />
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            item.checked
                              ? "text-slate-400 line-through"
                              : "text-slate-900"
                          }`}
                        >
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatEuro(item.effectivePrice)}
                          {unitLabel ? ` · ${unitLabel}` : ""}
                          {item.isEstimated ? " · Estimado" : ""}
                        </p>
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          onBlur={() => void saveNote(item)}
                          placeholder="Añadir comentario (ej. 2 briks, maduros)..."
                          className="mt-1.5 w-full max-w-xs rounded-lg border border-transparent bg-slate-100/80 px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-slate-300 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeItem(item.id)}
                      className="self-end rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600 sm:self-center"
                      title="Quitar de la lista"
                    >
                      Quitar
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
