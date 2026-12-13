"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Supermarket, UnitType } from "@/domain/types";
import { formatEuro, formatUnitPrice, SUPERMARKET_META } from "./formatters";
import { notifyShoppingListChanged } from "./list-sync";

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

type NoteStatus = "idle" | "saving" | "saved" | "error";

interface PendingRemoval {
  item: ShoppingItem;
  index: number;
  timerId: ReturnType<typeof setTimeout>;
}

function computeSubtotals(list: ShoppingItem[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const item of list) {
    if (item.effectivePrice !== null) {
      totals[item.supermarket] =
        (totals[item.supermarket] ?? 0) + item.effectivePrice;
    }
  }
  return totals;
}

export function ShoppingListView() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [noteStatus, setNoteStatus] = useState<Record<string, NoteStatus>>({});
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(
    null,
  );

  const noteTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const dirtyNotesRef = useRef<Record<string, string>>({});
  const pendingRemovalRef = useRef<PendingRemoval | null>(null);

  const syncNavCount = useCallback((nextItems: ShoppingItem[]) => {
    const unchecked = nextItems.filter((i) => !i.checked).length;
    notifyShoppingListChanged(unchecked);
  }, []);

  const flushDirtyNotes = useCallback(() => {
    const dirty = dirtyNotesRef.current;
    const ids = Object.keys(dirty);
    if (ids.length === 0) return;

    for (const id of ids) {
      if (noteTimers.current[id]) {
        clearTimeout(noteTimers.current[id]);
        delete noteTimers.current[id];
      }
      const value = dirty[id];
      delete dirty[id];
      void fetch(`/api/shopping-list/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: value.trim() }),
        keepalive: true,
      });
    }
  }, []);

  const refreshList = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      }
      try {
        const res = await fetch("/api/shopping-list");
        let data: { items?: ShoppingItem[]; error?: string } = {};
        try {
          data = (await res.json()) as typeof data;
        } catch {
          // Non-JSON error response
        }
        if (!res.ok) {
          throw new Error(data.error ?? "No se pudo cargar la lista");
        }
        const nextItems = data.items ?? [];
        setItems(nextItems);
        syncNavCount(nextItems);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo conectar con la lista",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncNavCount],
  );

  useEffect(() => {
    void refreshList(false);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshList(true);
      } else {
        flushDirtyNotes();
      }
    };
    const onPageHide = () => {
      flushDirtyNotes();
      if (pendingRemovalRef.current) {
        clearTimeout(pendingRemovalRef.current.timerId);
        const target = pendingRemovalRef.current;
        pendingRemovalRef.current = null;
        void fetch(`/api/shopping-list/${target.item.id}`, {
          method: "DELETE",
          keepalive: true,
        });
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      flushDirtyNotes();
      if (pendingRemovalRef.current) {
        clearTimeout(pendingRemovalRef.current.timerId);
        const target = pendingRemovalRef.current;
        pendingRemovalRef.current = null;
        void fetch(`/api/shopping-list/${target.item.id}`, {
          method: "DELETE",
          keepalive: true,
        });
      }
    };
  }, [refreshList, flushDirtyNotes]);

  async function toggleChecked(item: ShoppingItem) {
    if (pendingIds[item.id]) return;
    const nextChecked = !item.checked;
    setActionError(null);
    setPendingIds((prev) => ({ ...prev, [item.id]: true }));
    setItems((prev) => {
      const updated = prev.map((i) =>
        i.id === item.id ? { ...i, checked: nextChecked } : i,
      );
      syncNavCount(updated);
      return updated;
    });

    try {
      const res = await fetch(`/api/shopping-list/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked: nextChecked }),
      });
      if (!res.ok) {
        throw new Error("No se pudo guardar el cambio. Comprueba tu conexión.");
      }
    } catch (err) {
      // Rollback optimistic update on failure
      setItems((prev) => {
        const reverted = prev.map((i) =>
          i.id === item.id ? { ...i, checked: item.checked } : i,
        );
        syncNavCount(reverted);
        return reverted;
      });
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar el cambio. Inténtalo de nuevo.",
      );
    } finally {
      setPendingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  async function saveNote(item: ShoppingItem, explicitValue?: string) {
    if (noteTimers.current[item.id]) {
      clearTimeout(noteTimers.current[item.id]);
      delete noteTimers.current[item.id];
    }

    const raw = explicitValue ?? draftNotes[item.id] ?? item.notes ?? "";
    const normalized = raw.trim() || null;
    const current = item.notes?.trim() || null;

    if (normalized === current) {
      delete dirtyNotesRef.current[item.id];
      if (!normalized) {
        setOpenNotes((prev) => ({ ...prev, [item.id]: false }));
      }
      return;
    }

    setNoteStatus((prev) => ({ ...prev, [item.id]: "saving" }));
    try {
      const res = await fetch(`/api/shopping-list/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: raw.trim() }),
      });
      if (!res.ok) {
        throw new Error("Error al guardar la nota");
      }
      delete dirtyNotesRef.current[item.id];
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, notes: normalized } : i,
        ),
      );
      setNoteStatus((prev) => ({ ...prev, [item.id]: "saved" }));
      setTimeout(() => {
        setNoteStatus((prev) =>
          prev[item.id] === "saved" ? { ...prev, [item.id]: "idle" } : prev,
        );
      }, 1800);
      if (!normalized) {
        setOpenNotes((prev) => ({ ...prev, [item.id]: false }));
      }
    } catch {
      setNoteStatus((prev) => ({ ...prev, [item.id]: "error" }));
      setActionError("No se pudo guardar la nota. Comprueba tu conexión.");
    }
  }

  function handleNoteChange(item: ShoppingItem, value: string) {
    setDraftNotes((prev) => ({ ...prev, [item.id]: value }));
    dirtyNotesRef.current[item.id] = value;
    if (noteTimers.current[item.id]) {
      clearTimeout(noteTimers.current[item.id]);
    }
    noteTimers.current[item.id] = setTimeout(() => {
      void saveNote(item, value);
    }, 600);
  }

  async function commitRemoval(target: PendingRemoval) {
    try {
      const res = await fetch(`/api/shopping-list/${target.item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("No se pudo quitar el producto de la lista.");
      }
    } catch (err) {
      // Restore item if server deletion fails
      setItems((prev) => {
        if (prev.some((i) => i.id === target.item.id)) return prev;
        const copy = [...prev];
        copy.splice(Math.min(target.index, copy.length), 0, target.item);
        syncNavCount(copy);
        return copy;
      });
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo quitar el producto. Inténtalo de nuevo.",
      );
    }
  }

  function removeItem(item: ShoppingItem) {
    setActionError(null);
    delete dirtyNotesRef.current[item.id];
    if (noteTimers.current[item.id]) {
      clearTimeout(noteTimers.current[item.id]);
      delete noteTimers.current[item.id];
    }

    if (pendingRemovalRef.current) {
      clearTimeout(pendingRemovalRef.current.timerId);
      const prevTarget = pendingRemovalRef.current;
      pendingRemovalRef.current = null;
      setPendingRemoval(null);
      void commitRemoval(prevTarget);
    }

    const index = items.findIndex((i) => i.id === item.id);
    if (index === -1) return;

    const nextItems = items.filter((i) => i.id !== item.id);
    setItems(nextItems);
    syncNavCount(nextItems);

    const removal: PendingRemoval = {
      item,
      index,
      timerId: setTimeout(() => {
        pendingRemovalRef.current = null;
        setPendingRemoval(null);
        void commitRemoval(removal);
      }, 5000),
    };
    pendingRemovalRef.current = removal;
    setPendingRemoval(removal);
  }

  function undoRemove() {
    const active = pendingRemovalRef.current;
    if (!active) return;
    clearTimeout(active.timerId);
    pendingRemovalRef.current = null;
    setPendingRemoval(null);
    setItems((prev) => {
      if (prev.some((i) => i.id === active.item.id)) return prev;
      const copy = [...prev];
      copy.splice(Math.min(active.index, copy.length), 0, active.item);
      syncNavCount(copy);
      return copy;
    });
  }

  async function clearChecked() {
    if (clearing) return;
    setClearing(true);
    setActionError(null);
    try {
      const res = await fetch("/api/shopping-list?checkedOnly=true", {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("No se pudieron limpiar los productos tachados.");
      }
      setConfirmClear(false);
      await refreshList(true);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudieron limpiar los productos tachados.",
      );
    } finally {
      setClearing(false);
    }
  }

  function renderItemRow(item: ShoppingItem) {
    const unitLabel = formatUnitPrice(item.unitPrice, item.unitType);
    const noteValue = draftNotes[item.id] ?? item.notes ?? "";
    const hasNote = Boolean(noteValue.trim());
    const showNoteInput = Boolean(openNotes[item.id]) || hasNote;
    const status = noteStatus[item.id] ?? "idle";

    return (
      <li
        key={item.id}
        className={`p-3.5 sm:p-4 ${item.checked ? "bg-slate-50/80" : ""}`}
      >
        <div className="flex items-start justify-between gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                checked={item.checked}
                disabled={Boolean(pendingIds[item.id])}
                onChange={() => void toggleChecked(item)}
                className="h-5 w-5 rounded border-slate-300 accent-accent"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block text-sm font-semibold leading-snug ${
                  item.checked
                    ? "text-slate-500 line-through"
                    : "text-slate-900"
                }`}
              >
                {item.name}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs tabular-nums text-slate-600">
                {item.packagingText && <span>{item.packagingText} ·</span>}
                <span className="font-medium text-slate-800">
                  {formatEuro(item.effectivePrice)}
                </span>
                {unitLabel && <span>· {unitLabel}</span>}
                {item.isPromo && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                    Oferta
                  </span>
                )}
                {item.isEstimated && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    Estimado
                  </span>
                )}
              </span>
            </span>
          </label>

          <button
            type="button"
            aria-label={`Quitar ${item.name} de la lista`}
            onClick={() => removeItem(item)}
            className="min-h-11 shrink-0 cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700 sm:min-h-8 sm:py-1"
            title="Quitar de la lista"
          >
            Quitar
          </button>
        </div>

        {showNoteInput ? (
          <div className="mt-2 flex items-center gap-2 pl-9">
            <input
              type="text"
              aria-label={`Nota para ${item.name}`}
              value={noteValue}
              onChange={(e) => handleNoteChange(item, e.target.value)}
              onBlur={() => void saveNote(item)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              placeholder="Ej. 2 briks, maduros..."
              className="min-h-10 w-full max-w-sm rounded-lg border border-transparent bg-slate-100/80 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-500 focus:border-slate-300 focus:bg-white sm:min-h-9"
            />
            {status === "saving" && (
              <span className="shrink-0 text-[11px] text-slate-500">
                Guardando...
              </span>
            )}
            {status === "saved" && (
              <span className="shrink-0 text-[11px] font-medium text-accent-deep">
                Guardado
              </span>
            )}
            {status === "error" && (
              <span className="shrink-0 text-[11px] font-medium text-red-700">
                Error
              </span>
            )}
          </div>
        ) : (
          !item.checked && (
            <div className="mt-0.5 pl-9">
              <button
                type="button"
                onClick={() =>
                  setOpenNotes((prev) => ({
                    ...prev,
                    [item.id]: true,
                  }))
                }
                className="inline-flex min-h-11 cursor-pointer items-center py-1 text-xs font-medium text-slate-600 transition hover:text-slate-900 sm:min-h-8"
              >
                + Nota
              </button>
            </div>
          )
        )}
      </li>
    );
  }

  const checkedCount = items.filter((i) => i.checked).length;
  const subtotals = computeSubtotals(items);
  const grandTotal = Object.values(subtotals).reduce((sum, v) => sum + v, 0);

  const grouped = items.reduce<Record<string, ShoppingItem[]>>((acc, item) => {
    (acc[item.supermarket] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Lista de la compra
          </h1>
          <p className="mt-0.5 text-xs tabular-nums text-slate-500">
            {loading ? (
              "Cargando lista..."
            ) : (
              <>
                Total estimado:{" "}
                <span className="font-semibold text-slate-900">
                  {formatEuro(grandTotal)}
                </span>{" "}
                · {checkedCount} de {items.length} en el carro
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void refreshList(true)}
            className="min-h-11 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 sm:min-h-9"
          >
            {refreshing ? "Actualizando..." : "Actualizar"}
          </button>

          {checkedCount > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:translate-y-px sm:min-h-9"
            >
              Limpiar tachados ({checkedCount})
            </button>
          )}

          {checkedCount > 0 && confirmClear && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={clearing}
                onClick={() => void clearChecked()}
                className="min-h-11 cursor-pointer rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50 sm:min-h-9"
              >
                {clearing ? "Limpiando..." : `Borrar ${checkedCount}`}
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={() => setConfirmClear(false)}
                className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 sm:min-h-9"
              >
                Cancelar
              </button>
            </div>
          )}

          {items.length > 0 && !confirmClear && (
            <Link
              href="/comparador"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 active:translate-y-px sm:min-h-9"
            >
              + Añadir
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refreshList(false)}
            className="min-h-10 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 transition hover:bg-amber-100 sm:min-h-9"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading && (
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <div className="h-5 w-24 animate-pulse rounded-full bg-slate-200" />
            <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-2 p-4">
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            Tu lista está vacía. Añade productos desde el Comparador.
          </p>
          <Link
            href="/comparador"
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 active:translate-y-px sm:min-h-9"
          >
            Ir al Comparador
          </Link>
        </div>
      )}

      {Object.entries(grouped).map(([marketKey, groupItems]) => {
        const market = marketKey as Supermarket;
        const meta = SUPERMARKET_META[market];
        const pendingItems = groupItems.filter((item) => !item.checked);
        const checkedItems = groupItems.filter((item) => item.checked);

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
              <span className="text-xs font-semibold tabular-nums text-slate-700">
                Subtotal: {formatEuro(subtotals[market] ?? 0)}
              </span>
            </div>

            {pendingItems.length > 0 && (
              <ul className="divide-y divide-slate-100">
                {pendingItems.map(renderItemRow)}
              </ul>
            )}

            {checkedItems.length > 0 && (
              <div>
                <div className="border-y border-slate-100 bg-slate-50/90 px-4 py-2 text-xs font-semibold text-slate-600">
                  En el carro ({checkedItems.length})
                </div>
                <ul className="divide-y divide-slate-100">
                  {checkedItems.map(renderItemRow)}
                </ul>
              </div>
            )}
          </section>
        );
      })}

      {(pendingRemoval || actionError) && (
        <div className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 space-y-2 sm:right-6 sm:bottom-6 sm:left-auto sm:w-full sm:max-w-md">
          {pendingRemoval && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white shadow-md"
            >
              <span className="truncate">
                Quitado{" "}
                <strong className="font-semibold">
                  {pendingRemoval.item.name}
                </strong>
              </span>
              <button
                type="button"
                onClick={undoRemove}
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
