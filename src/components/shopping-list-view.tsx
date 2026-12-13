"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Supermarket, UnitType } from "@/domain/types";
import { EstimatedBadge } from "./estimated-badge";
import { formatEuro, formatUnitPrice } from "./formatters";
import { SupermarketMark } from "./supermarket-mark";
import {
  clearPendingListDelete,
  isListItemPendingDelete,
  markPendingListDelete,
  notifyShoppingListChanged,
} from "./list-sync";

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
type ClearScope = "all" | Supermarket;

interface PendingRemoval {
  item: ShoppingItem;
  index: number;
  timerId: ReturnType<typeof setTimeout>;
}

const NOTE_MAX_LENGTH = 140;
const ROLLING_SETTLE_MS = 2500;
const POLL_INTERVAL_MS = 30000;

function computeTotals(list: ShoppingItem[]) {
  const totalByStore: Record<string, number> = {};
  const pendingByStore: Record<string, number> = {};
  let grandTotal = 0;
  let pendingTotal = 0;
  let unpricedCount = 0;

  for (const item of list) {
    if (item.effectivePrice === null) {
      unpricedCount += 1;
      continue;
    }
    totalByStore[item.supermarket] =
      (totalByStore[item.supermarket] ?? 0) + item.effectivePrice;
    grandTotal += item.effectivePrice;
    if (!item.checked) {
      pendingByStore[item.supermarket] =
        (pendingByStore[item.supermarket] ?? 0) + item.effectivePrice;
      pendingTotal += item.effectivePrice;
    }
  }

  return {
    totalByStore,
    pendingByStore,
    grandTotal,
    pendingTotal,
    unpricedCount,
  };
}

function formatClockTime(date: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ShoppingListView() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [collapsedStores, setCollapsedStores] = useState<
    Record<string, boolean>
  >({});
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);
  const [noteStatus, setNoteStatus] = useState<Record<string, NoteStatus>>({});
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [settlingIds, setSettlingIds] = useState<Record<string, boolean>>({});
  const [confirmClearScope, setConfirmClearScope] =
    useState<ClearScope | null>(null);
  const [clearingScope, setClearingScope] = useState<ClearScope | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(
    null,
  );

  const noteTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const rollingSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const dirtyNotesRef = useRef<Record<string, string>>({});
  const pendingRemovalRef = useRef<PendingRemoval | null>(null);
  const menuTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!openMenuId) return;
    const activeId = openMenuId;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(`[data-row-menu="${activeId}"]`)
      ) {
        return;
      }
      setOpenMenuId(null);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenuId(null);
        menuTriggerRefs.current[activeId]?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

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
        body: JSON.stringify({ notes: value.trim().slice(0, NOTE_MAX_LENGTH) }),
        keepalive: true,
      });
    }
  }, []);

  const refreshList = useCallback(
    async (mode: "initial" | "manual" | "background" = "initial") => {
      if (mode === "manual") {
        setRefreshing(true);
        setActionError(null);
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
        const nextItems = (data.items ?? []).filter(
          (item) => !isListItemPendingDelete(item.id),
        );
        setItems(nextItems);
        syncNavCount(nextItems);
        setLastSyncedAt(formatClockTime(new Date()));
        setError(null);
      } catch (err) {
        if (mode === "initial") {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo conectar con la lista",
          );
        } else if (mode === "manual") {
          setActionError(
            err instanceof Error
              ? err.message
              : "No se pudo actualizar la lista. Comprueba tu conexión.",
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncNavCount],
  );

  useEffect(() => {
    void refreshList("initial");

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshList("background");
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
        }).finally(() => {
          clearPendingListDelete(target.item.id, target.item.productId);
        });
      }
    };

    // Lightweight visibility-aware polling so concurrent household shoppers stay in sync
    const pollInterval = setInterval(() => {
      if (
        document.visibilityState !== "visible" ||
        pendingRemovalRef.current !== null ||
        Object.keys(dirtyNotesRef.current).length > 0
      ) {
        return;
      }
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
        return;
      }
      void refreshList("background");
    }, POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      if (rollingSettleTimerRef.current) {
        clearTimeout(rollingSettleTimerRef.current);
      }
      flushDirtyNotes();
      if (pendingRemovalRef.current) {
        clearTimeout(pendingRemovalRef.current.timerId);
        const target = pendingRemovalRef.current;
        pendingRemovalRef.current = null;
        void fetch(`/api/shopping-list/${target.item.id}`, {
          method: "DELETE",
          keepalive: true,
        }).finally(() => {
          clearPendingListDelete(target.item.id, target.item.productId);
        });
      }
    };
  }, [refreshList, flushDirtyNotes]);

  function scheduleRollingSettle() {
    if (rollingSettleTimerRef.current) {
      clearTimeout(rollingSettleTimerRef.current);
    }
    rollingSettleTimerRef.current = setTimeout(() => {
      rollingSettleTimerRef.current = null;
      setSettlingIds({});
    }, ROLLING_SETTLE_MS);
  }

  async function toggleChecked(item: ShoppingItem) {
    if (pendingIds[item.id]) return;
    const nextChecked = !item.checked;
    setActionError(null);
    setPendingIds((prev) => ({ ...prev, [item.id]: true }));

    // Shared rolling inactivity timer prevents rows from jumping mid-sequence
    if (nextChecked) {
      setSettlingIds((prev) => ({ ...prev, [item.id]: true }));
      scheduleRollingSettle();
    } else {
      setSettlingIds((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }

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
      setSettlingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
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

    const raw = (explicitValue ?? draftNotes[item.id] ?? item.notes ?? "").slice(
      0,
      NOTE_MAX_LENGTH,
    );
    const normalized = raw.trim() || null;
    const current = item.notes?.trim() || null;

    if (normalized === current) {
      delete dirtyNotesRef.current[item.id];
      setDraftNotes((prev) => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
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
      setDraftNotes((prev) => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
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
    const clamped = value.slice(0, NOTE_MAX_LENGTH);
    setDraftNotes((prev) => ({ ...prev, [item.id]: clamped }));
    dirtyNotesRef.current[item.id] = clamped;
    if (noteTimers.current[item.id]) {
      clearTimeout(noteTimers.current[item.id]);
    }
    noteTimers.current[item.id] = setTimeout(() => {
      void saveNote(item, clamped);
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
      clearPendingListDelete(target.item.id, target.item.productId);
    } catch (err) {
      clearPendingListDelete(target.item.id, target.item.productId);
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
    setOpenMenuId(null);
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

    markPendingListDelete(item.id, item.productId);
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
    clearPendingListDelete(active.item.id, active.item.productId);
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

  async function clearChecked(scope: ClearScope) {
    if (clearingScope) return;
    setClearingScope(scope);
    setActionError(null);
    try {
      const query =
        scope === "all"
          ? "checkedOnly=true"
          : `checkedOnly=true&supermarket=${encodeURIComponent(scope)}`;
      const res = await fetch(`/api/shopping-list?${query}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("No se pudieron vaciar los productos del carro.");
      }
      setConfirmClearScope(null);
      await refreshList("background");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudieron vaciar los productos del carro.",
      );
    } finally {
      setClearingScope(null);
    }
  }

  function renderClearControls(
    scope: ClearScope,
    count: number,
    compact = false,
  ) {
    if (count === 0) return null;
    const isConfirming = confirmClearScope === scope;
    const isBusy = clearingScope === scope;

    if (!isConfirming) {
      return (
        <button
          type="button"
          onClick={() => setConfirmClearScope(scope)}
          className={`cursor-pointer rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-700 transition hover:bg-slate-100 active:translate-y-px ${
            compact
              ? "min-h-9 px-2.5 py-1 text-[11px] sm:min-h-7"
              : "min-h-11 px-3.5 py-2 text-xs sm:min-h-9"
          }`}
        >
          Vaciar carro ({count})
        </button>
      );
    }

    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void clearChecked(scope)}
          className={`cursor-pointer rounded-xl bg-red-600 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50 ${
            compact
              ? "min-h-9 px-2.5 py-1 text-[11px] sm:min-h-7"
              : "min-h-11 px-3 py-2 text-xs sm:min-h-9"
          }`}
        >
          {isBusy ? "Vaciando..." : `Confirmar vaciado (${count})`}
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setConfirmClearScope(null)}
          className={`cursor-pointer rounded-xl border border-slate-300 bg-white font-medium text-slate-600 transition hover:bg-slate-50 ${
            compact
              ? "min-h-9 px-2.5 py-1 text-[11px] sm:min-h-7"
              : "min-h-11 px-3 py-2 text-xs sm:min-h-9"
          }`}
        >
          Cancelar
        </button>
      </div>
    );
  }

  function renderItemRow(item: ShoppingItem) {
    const checkboxId = `list-item-${item.id}`;
    const menuId = `list-item-menu-${item.id}`;
    const unitLabel = formatUnitPrice(item.unitPrice, item.unitType);
    const noteValue = draftNotes[item.id] ?? item.notes ?? "";
    const hasNote = Boolean(noteValue.trim());
    const showNoteInput =
      !item.checked && (Boolean(openNotes[item.id]) || hasNote);
    const onlyRemoveAvailable = item.checked;
    const menuOpen = !onlyRemoveAvailable && openMenuId === item.id;
    const status = noteStatus[item.id] ?? "idle";

    return (
      <li
        key={item.id}
        className={`px-3.5 py-3 sm:px-4 sm:py-3.5 ${
          item.checked ? "bg-slate-50/80" : ""
        }`}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {/* Single label wraps checkbox + non-interactive text so there is zero dead gap */}
            <label
              htmlFor={checkboxId}
              className="flex min-h-11 cursor-pointer items-start gap-3 sm:min-h-0"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={item.checked}
                  disabled={Boolean(pendingIds[item.id])}
                  onChange={() => void toggleChecked(item)}
                  className="h-5 w-5 cursor-pointer rounded border-slate-300 accent-accent"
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
                <span
                  className={`mt-0.5 block text-xs tabular-nums ${
                    item.checked ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {item.packagingText ? `${item.packagingText} · ` : ""}
                  <span
                    className={
                      item.checked
                        ? "font-medium text-slate-500"
                        : "font-medium text-slate-800"
                    }
                  >
                    {formatEuro(item.effectivePrice)}
                  </span>
                  {unitLabel && (
                    <>
                      {" · "}
                      <span
                        className={
                          item.checked
                            ? "font-medium text-slate-400"
                            : "font-semibold text-accent-deep"
                        }
                      >
                        {unitLabel}
                      </span>
                    </>
                  )}
                </span>
              </span>
            </label>

            <div className="pl-8">
              {(item.isPromo || item.isEstimated) && (
                <div className="mt-1.5 flex flex-wrap items-start gap-1.5">
                  {item.isPromo && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                      Oferta
                    </span>
                  )}
                  {item.isEstimated && <EstimatedBadge />}
                </div>
              )}

              {item.checked && hasNote && (
                <p className="mt-1.5 text-xs text-slate-600">
                  Nota: {noteValue}
                </p>
              )}

              {showNoteInput && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    autoFocus={autoFocusNoteId === item.id}
                    maxLength={NOTE_MAX_LENGTH}
                    aria-label={`Nota para ${item.name}`}
                    value={noteValue}
                    onChange={(e) => handleNoteChange(item, e.target.value)}
                    onBlur={() => {
                      if (autoFocusNoteId === item.id) setAutoFocusNoteId(null);
                      void saveNote(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") {
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="Ej. 2 briks, maduros..."
                    className="min-h-10 w-full max-w-sm rounded-lg border border-transparent bg-slate-100/80 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-500 focus:border-slate-300 focus:bg-white sm:min-h-9"
                  />
                  {noteValue.length >= 100 && (
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-500">
                      {noteValue.length}/{NOTE_MAX_LENGTH}
                    </span>
                  )}
                  <span
                    role="status"
                    aria-live="polite"
                    className={`shrink-0 text-[11px] ${
                      status === "saved"
                        ? "font-medium text-accent-deep"
                        : "text-slate-500"
                    }`}
                  >
                    {status === "saving"
                      ? "Guardando..."
                      : status === "saved"
                        ? "Guardado"
                        : ""}
                  </span>
                  {status === "error" && (
                    <button
                      type="button"
                      onClick={() => void saveNote(item)}
                      className="shrink-0 cursor-pointer text-[11px] font-semibold text-red-700 underline underline-offset-2"
                    >
                      Error · Reintentar
                    </button>
                  )}
                </div>
              )}

              {menuOpen && (
                <div
                  id={menuId}
                  data-row-menu={item.id}
                  className="mt-2 flex flex-wrap items-center gap-2"
                >
                  {!showNoteInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setAutoFocusNoteId(item.id);
                        setOpenNotes((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }));
                      }}
                      className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:min-h-8"
                    >
                      + Nota / cant.
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Quitar ${item.name} de la lista`}
                    onClick={() => removeItem(item)}
                    className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 sm:min-h-8"
                  >
                    Quitar de la lista
                  </button>
                </div>
              )}
            </div>
          </div>

          {onlyRemoveAvailable ? (
            <button
              type="button"
              aria-label={`Quitar ${item.name} de la lista`}
              onClick={() => removeItem(item)}
              className="flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg px-2.5 text-xs font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-700 sm:min-h-8"
            >
              Quitar
            </button>
          ) : (
            <button
              ref={(el) => {
                menuTriggerRefs.current[item.id] = el;
              }}
              type="button"
              data-row-menu={item.id}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-haspopup="true"
              aria-label={`Opciones para ${item.name}`}
              onClick={() =>
                setOpenMenuId((prev) => (prev === item.id ? null : item.id))
              }
              className={`flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-sm font-bold transition sm:min-h-8 sm:min-w-8 ${
                menuOpen
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              ⋯
            </button>
          )}
        </div>
      </li>
    );
  }

  const checkedCount = items.filter((i) => i.checked).length;
  const allChecked = items.length > 0 && checkedCount === items.length;
  const hasAnyNotes = items.some((i) => Boolean(i.notes?.trim()));
  const {
    totalByStore,
    pendingByStore,
    grandTotal,
    pendingTotal,
    unpricedCount,
  } = computeTotals(items);

  const grouped = items.reduce<Record<string, ShoppingItem[]>>((acc, item) => {
    (acc[item.supermarket] ??= []).push(item);
    return acc;
  }, {});
  const storeCount = Object.keys(grouped).length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Lista de la compra
          </h1>
          <p className="mt-0.5 text-xs tabular-nums text-slate-600">
            {loading ? (
              "Cargando lista..."
            ) : checkedCount > 0 ? (
              <>
                Pendiente:{" "}
                <span className="font-semibold text-slate-900">
                  {formatEuro(pendingTotal)}
                </span>{" "}
                · Total: {formatEuro(grandTotal)} · {checkedCount} de{" "}
                {items.length} en el carro
              </>
            ) : (
              <>
                Total estimado:{" "}
                <span className="font-semibold text-slate-900">
                  {formatEuro(grandTotal)}
                </span>{" "}
                · {items.length} producto{items.length === 1 ? "" : "s"}
              </>
            )}
          </p>
          {!loading && (hasAnyNotes || unpricedCount > 0 || lastSyncedAt) && (
            <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
              {[
                hasAnyNotes ? "Estimado a 1 ud./producto" : null,
                unpricedCount > 0
                  ? `Sin precio en ${unpricedCount} prod.`
                  : null,
                lastSyncedAt ? `Actualizado ${lastSyncedAt}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>

        {!loading && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void refreshList("manual")}
              className="min-h-11 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 sm:min-h-9"
            >
              {refreshing ? "Actualizando..." : "Actualizar"}
            </button>

            {!allChecked && renderClearControls("all", checkedCount, false)}
          </div>
        )}
      </div>

      {!loading && allChecked && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-border bg-accent-soft px-4 py-3 text-xs text-accent-deep"
        >
          <div>
            <p className="font-semibold">¡Todo en el carro!</p>
            <p className="mt-0.5 tabular-nums">
              Compra completada · Total estimado: {formatEuro(grandTotal)}
            </p>
          </div>
          {renderClearControls("all", checkedCount, true)}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refreshList("initial")}
            className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-semibold text-amber-900 transition hover:bg-amber-100 sm:min-h-9"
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
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:min-h-9"
          >
            Ir al Comparador
          </Link>
        </div>
      )}

      {Object.entries(grouped).map(([marketKey, groupItems]) => {
        const market = marketKey as Supermarket;
        // Newly checked items stay in pendingItems until 2.5s of inactivity passes
        const pendingItems = groupItems.filter(
          (item) => !item.checked || Boolean(settlingIds[item.id]),
        );
        const checkedItems = groupItems.filter(
          (item) => item.checked && !settlingIds[item.id],
        );
        const storeCheckedTotal = groupItems.filter((item) => item.checked).length;
        const storeTotal = totalByStore[market] ?? 0;
        const storePending = pendingByStore[market] ?? 0;
        const isCollapsible = storeCount >= 2;
        const isCollapsed = isCollapsible && Boolean(collapsedStores[market]);
        const panelId = `store-panel-${market}`;

        return (
          <section
            key={market}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            {isCollapsible ? (
              <h2 className="border-b border-slate-100 bg-slate-50">
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  aria-controls={panelId}
                  onClick={() =>
                    setCollapsedStores((prev) => ({
                      ...prev,
                      [market]: !prev[market],
                    }))
                  }
                  className="flex min-h-11 w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-slate-100/80 sm:min-h-0"
                >
                  <span className="flex items-center gap-2">
                    <SupermarketMark supermarket={market} variant="heading" />
                    <span className="text-[11px] font-medium tabular-nums text-slate-500">
                      ({groupItems.length})
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-xs font-semibold tabular-nums text-slate-700">
                    <span>
                      {storeCheckedTotal > 0
                        ? `Pendiente: ${formatEuro(storePending)} · Total: ${formatEuro(storeTotal)}`
                        : `Subtotal: ${formatEuro(storeTotal)}`}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-[11px] text-slate-500"
                    >
                      {isCollapsed ? "▸" : "▾"}
                    </span>
                  </span>
                </button>
              </h2>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <SupermarketMark
                  supermarket={market}
                  variant="heading"
                  as="h2"
                />
                <span className="text-xs font-semibold tabular-nums text-slate-700">
                  {storeCheckedTotal > 0
                    ? `Pendiente: ${formatEuro(storePending)} · Total: ${formatEuro(storeTotal)}`
                    : `Subtotal: ${formatEuro(storeTotal)}`}
                </span>
              </div>
            )}

            {!isCollapsed && (
              <div id={panelId}>
                {pendingItems.length > 0 && (
                  <ul className="divide-y divide-slate-100">
                    {pendingItems.map(renderItemRow)}
                  </ul>
                )}

                {checkedItems.length > 0 && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 bg-slate-50/90 px-4 py-2 text-xs font-semibold text-slate-600">
                      <span>
                        {pendingItems.length === 0
                          ? `Todo en el carro (${checkedItems.length})`
                          : `En el carro (${checkedItems.length})`}
                      </span>
                      {storeCount > 1 &&
                        renderClearControls(market, storeCheckedTotal, true)}
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {checkedItems.map(renderItemRow)}
                    </ul>
                  </div>
                )}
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
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white shadow-xs"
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
              className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 shadow-xs"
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
