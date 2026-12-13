"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CategoryCombobox } from "./category-combobox";
import type { CategoryOption, ProductListItem } from "./formatters";
import {
  clearPendingListDelete,
  isListItemPendingDelete,
  isProductPendingDelete,
  markPendingListDelete,
  notifyShoppingListChanged,
} from "./list-sync";
import { LAST_COMPARATOR_URL_KEY } from "./nav-bar";
import { ProductCard } from "./product-card";

type SortMode = "unit_price" | "price" | "frequent" | "recent" | "name";
type SupermarketFilter = "" | "mercadona" | "lidl";

const SORT_LABELS: Record<SortMode, string> = {
  unit_price: "€/kg o €/L (más barato)",
  price: "Precio total",
  frequent: "Más frecuentes",
  recent: "Últimos comprados",
  name: "Nombre (A-Z)",
};

const SORT_SHORT_LABELS: Record<SortMode, string> = {
  unit_price: "€/kg o €/L",
  price: "Precio total",
  frequent: "Frecuentes",
  recent: "Recientes",
  name: "A-Z",
};

const VALID_SORTS = new Set<SortMode>(Object.keys(SORT_LABELS) as SortMode[]);
const PAGE_STEP = 60;

function parseSort(value: string | null): SortMode {
  return value && VALID_SORTS.has(value as SortMode)
    ? (value as SortMode)
    : "unit_price";
}

function parseSupermarket(value: string | null): SupermarketFilter {
  return value === "mercadona" || value === "lidl" ? value : "";
}

interface PendingListRemoval {
  productId: string;
  productName: string;
  shoppingListItemId: string;
  timerId: ReturnType<typeof setTimeout>;
}

interface RecentCategoryMove {
  product: ProductListItem;
  previousIndex: number;
  categoryName: string;
  previousCategoryId: number;
  wasRemovedByFilter: boolean;
  timerId: ReturnType<typeof setTimeout>;
}

export function ComparatorView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlQuery = searchParams.get("q")?.trim() ?? "";
  const supermarket = parseSupermarket(searchParams.get("supermarket"));
  const rawCategoryId = searchParams.get("categoryId") ?? "";
  const onlyPromos = searchParams.get("onlyPromos") === "true";
  const sort = parseSort(searchParams.get("sort"));

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showBackToSearch, setShowBackToSearch] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [catReloadTick, setCatReloadTick] = useState(0);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [pendingRemoval, setPendingRemoval] =
    useState<PendingListRemoval | null>(null);
  const [recentMove, setRecentMove] = useState<RecentCategoryMove | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const loadMoreControllerRef = useRef<AbortController | null>(null);
  const pendingRemovalRef = useRef<PendingListRemoval | null>(null);
  const recentMoveRef = useRef<RecentCategoryMove | null>(null);

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQueryInput(urlQuery);
  }

  // Persist current /comparador?... URL so returning from Lista preserves context
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const qs = searchParams.toString();
      const fullUrl = qs ? `${pathname}?${qs}` : pathname;
      window.sessionStorage.setItem(LAST_COMPARATOR_URL_KEY, fullUrl);
    } catch {
      // Ignore sessionStorage errors
    }
  }, [pathname, searchParams]);

  // Show subtle mobile "↑ Buscar" button when scrolled down
  useEffect(() => {
    function onScroll() {
      setShowBackToSearch(window.scrollY > 420);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const updateUrl = useCallback(
    (patch: {
      q?: string;
      supermarket?: SupermarketFilter;
      categoryId?: string;
      onlyPromos?: boolean;
      sort?: SortMode;
    }) => {
      const next = new URLSearchParams(searchParams.toString());

      if (patch.q !== undefined) {
        if (patch.q.trim()) next.set("q", patch.q.trim());
        else next.delete("q");
      }
      if (patch.supermarket !== undefined) {
        if (patch.supermarket) next.set("supermarket", patch.supermarket);
        else next.delete("supermarket");
      }
      if (patch.categoryId !== undefined) {
        if (patch.categoryId) next.set("categoryId", patch.categoryId);
        else next.delete("categoryId");
      }
      if (patch.onlyPromos !== undefined) {
        if (patch.onlyPromos) next.set("onlyPromos", "true");
        else next.delete("onlyPromos");
      }
      if (patch.sort !== undefined) {
        if (patch.sort !== "unit_price") next.set("sort", patch.sort);
        else next.delete("sort");
      }

      const nextStr = next.toString();
      if (nextStr !== searchParams.toString()) {
        router.replace(nextStr ? `${pathname}?${nextStr}` : pathname, {
          scroll: false,
        });
      }
    },
    [pathname, router, searchParams],
  );

  // Desktop keyboard shortcut: "/" focuses search input
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = queryInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
      updateUrl({ q: trimmed });
    }, 250);
    return () => clearTimeout(timer);
  }, [queryInput, urlQuery, updateUrl]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/categories")
      .then((res) =>
        res.ok
          ? res.json()
          : Promise.reject(new Error("No se cargaron las categorías")),
      )
      .then((data: { items?: CategoryOption[] }) => {
        if (!cancelled) {
          setCategories(data.items ?? []);
          setCategoriesLoaded(true);
          setCategoriesError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCategoriesError(
            err instanceof Error
              ? err.message
              : "No se cargaron las categorías",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick, catReloadTick]);

  // Validate categoryId against loaded categories to prevent contradictory filter counts
  const parsedCategoryNum = rawCategoryId
    ? Number.parseInt(rawCategoryId, 10)
    : null;
  const matchedCategory =
    parsedCategoryNum !== null && Number.isFinite(parsedCategoryNum)
      ? (categories.find((c) => c.id === parsedCategoryNum) ?? null)
      : null;
  const effectiveCategoryId =
    categoriesLoaded && rawCategoryId && !matchedCategory ? "" : rawCategoryId;

  useEffect(() => {
    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
      loadMoreControllerRef.current = null;
      setLoadingMore(false);
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (urlQuery) params.set("q", urlQuery);
    if (supermarket) params.set("supermarket", supermarket);
    if (effectiveCategoryId) params.set("categoryId", effectiveCategoryId);
    if (onlyPromos) params.set("onlyPromos", "true");
    params.set("sort", sort);
    params.set("limit", String(PAGE_STEP));
    params.set("offset", "0");

    setIsFetching(true);

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        let data: {
          items?: ProductListItem[];
          total?: number;
          error?: string;
        } = {};
        try {
          data = (await res.json()) as typeof data;
        } catch {
          // Non-JSON response
        }
        if (!res.ok) {
          throw new Error(data.error ?? "No se pudieron cargar los productos");
        }
        return data;
      })
      .then((data) => {
        const reconciled = (data.items ?? []).map((item) =>
          isProductPendingDelete(item.id)
            ? { ...item, inShoppingList: false, shoppingListItemId: null }
            : item,
        );
        setProducts(reconciled);
        setTotal(data.total ?? 0);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Error desconocido");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setInitialLoading(false);
          setIsFetching(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [urlQuery, supermarket, effectiveCategoryId, onlyPromos, sort, reloadTick]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetch("/api/shopping-list")
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              data: {
                items?: Array<{ id: string; productId: string }>;
              } | null,
            ) => {
              if (!data?.items) return;
              const byProduct = new Map(
                data.items
                  .filter((item) => !isListItemPendingDelete(item.id))
                  .map((item) => [item.productId, item.id]),
              );
              setProducts((prev) =>
                prev.map((prod) => {
                  const listId = byProduct.get(prod.id) ?? null;
                  return {
                    ...prod,
                    inShoppingList: listId !== null,
                    shoppingListItemId: listId,
                  };
                }),
              );
            },
          )
          .catch(() => {});
      }
    };

    const flushPending = () => {
      if (pendingRemovalRef.current) {
        clearTimeout(pendingRemovalRef.current.timerId);
        const target = pendingRemovalRef.current;
        pendingRemovalRef.current = null;
        void fetch(`/api/shopping-list/${target.shoppingListItemId}`, {
          method: "DELETE",
          keepalive: true,
        }).finally(() => {
          clearPendingListDelete(target.shoppingListItemId, target.productId);
        });
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushPending);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushPending);
      loadMoreControllerRef.current?.abort();
      flushPending();
      if (recentMoveRef.current) {
        clearTimeout(recentMoveRef.current.timerId);
      }
    };
  }, []);

  async function handleLoadMore() {
    if (loadingMore || isFetching || products.length >= total) return;
    loadMoreControllerRef.current?.abort();
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;
    setLoadingMore(true);
    setActionError(null);

    try {
      const params = new URLSearchParams();
      if (urlQuery) params.set("q", urlQuery);
      if (supermarket) params.set("supermarket", supermarket);
      if (effectiveCategoryId) params.set("categoryId", effectiveCategoryId);
      if (onlyPromos) params.set("onlyPromos", "true");
      params.set("sort", sort);
      params.set("limit", String(PAGE_STEP));
      params.set("offset", String(products.length));

      const res = await fetch(`/api/products?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error("No se pudieron cargar más productos.");
      }
      const data = (await res.json()) as {
        items?: ProductListItem[];
        total?: number;
      };
      if (controller.signal.aborted) return;

      const nextBatch = (data.items ?? []).map((item) =>
        isProductPendingDelete(item.id)
          ? { ...item, inShoppingList: false, shoppingListItemId: null }
          : item,
      );
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...nextBatch.filter((p) => !seen.has(p.id))];
      });
      if (typeof data.total === "number") {
        setTotal(data.total);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar más productos.",
      );
    } finally {
      if (!controller.signal.aborted) {
        loadMoreControllerRef.current = null;
        setLoadingMore(false);
      }
    }
  }

  async function commitListRemoval(target: PendingListRemoval) {
    try {
      const res = await fetch(
        `/api/shopping-list/${target.shoppingListItemId}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        throw new Error("No se pudo quitar de la lista.");
      }
      clearPendingListDelete(target.shoppingListItemId, target.productId);
      notifyShoppingListChanged();
    } catch (err) {
      clearPendingListDelete(target.shoppingListItemId, target.productId);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === target.productId
            ? {
                ...item,
                inShoppingList: true,
                shoppingListItemId: target.shoppingListItemId,
              }
            : item,
        ),
      );
      notifyShoppingListChanged({ delta: 1 });
      setActionError(
        err instanceof Error ? err.message : "No se pudo quitar de la lista.",
      );
    }
  }

  async function handleToggleList(product: ProductListItem) {
    setActionError(null);

    if (product.inShoppingList && product.shoppingListItemId) {
      if (pendingRemovalRef.current) {
        clearTimeout(pendingRemovalRef.current.timerId);
        const prevTarget = pendingRemovalRef.current;
        pendingRemovalRef.current = null;
        setPendingRemoval(null);
        void commitListRemoval(prevTarget);
      }

      const itemId = product.shoppingListItemId;
      markPendingListDelete(itemId, product.id);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, inShoppingList: false, shoppingListItemId: null }
            : item,
        ),
      );
      notifyShoppingListChanged({ delta: -1 });
      setLiveStatus(`${product.name} quitado de la lista`);

      const removal: PendingListRemoval = {
        productId: product.id,
        productName: product.name,
        shoppingListItemId: itemId,
        timerId: setTimeout(() => {
          pendingRemovalRef.current = null;
          setPendingRemoval(null);
          void commitListRemoval(removal);
        }, 5000),
      };
      pendingRemovalRef.current = removal;
      setPendingRemoval(removal);
      return;
    }

    if (pendingRemovalRef.current?.productId === product.id) {
      undoListRemoval();
      return;
    }

    const res = await fetch("/api/shopping-list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    if (!res.ok) {
      throw new Error("No se pudo añadir a la lista. Inténtalo de nuevo.");
    }
    const data = (await res.json()) as { item?: { id: string } };
    setProducts((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? {
              ...item,
              inShoppingList: true,
              shoppingListItemId: data.item?.id ?? null,
            }
          : item,
      ),
    );
    notifyShoppingListChanged({ delta: 1 });
    setLiveStatus(`${product.name} añadido a la lista`);
  }

  function undoListRemoval() {
    const active = pendingRemovalRef.current;
    if (!active) return;
    clearTimeout(active.timerId);
    clearPendingListDelete(active.shoppingListItemId, active.productId);
    pendingRemovalRef.current = null;
    setPendingRemoval(null);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === active.productId
          ? {
              ...item,
              inShoppingList: true,
              shoppingListItemId: active.shoppingListItemId,
            }
          : item,
      ),
    );
    notifyShoppingListChanged({ delta: 1 });
    setLiveStatus(`${active.productName} restaurado en la lista`);
  }

  async function handleChangeCategory(
    product: ProductListItem,
    nextCategoryId: number,
  ) {
    const res = await fetch(`/api/products/${product.id}/category`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId: nextCategoryId }),
    });
    if (!res.ok) {
      throw new Error("No se pudo guardar la categoría. Inténtalo de nuevo.");
    }
    const updated = (await res.json()) as {
      categoryId: number;
      categoryName: string;
      categorySlug: string;
    };

    const previousIndex = products.findIndex((p) => p.id === product.id);
    const targetCatMeta = categories.find((c) => c.id === updated.categoryId);
    const matchesActiveFilter =
      !matchedCategory ||
      updated.categoryId === matchedCategory.id ||
      targetCatMeta?.parentId === matchedCategory.id;

    setProducts((prev) => {
      if (!matchesActiveFilter) {
        return prev.filter((item) => item.id !== product.id);
      }
      return prev.map((item) =>
        item.id === product.id
          ? {
              ...item,
              categoryId: updated.categoryId,
              categoryName: updated.categoryName,
              categorySlug: updated.categorySlug,
              categorySource: "manual",
            }
          : item,
      );
    });
    if (!matchesActiveFilter) {
      setTotal((prev) => Math.max(0, prev - 1));
    }

    if (recentMoveRef.current) {
      clearTimeout(recentMoveRef.current.timerId);
    }
    const move: RecentCategoryMove = {
      product,
      previousIndex: previousIndex === -1 ? 0 : previousIndex,
      categoryName: updated.categoryName,
      previousCategoryId: product.categoryId,
      wasRemovedByFilter: !matchesActiveFilter,
      timerId: setTimeout(() => {
        recentMoveRef.current = null;
        setRecentMove(null);
      }, 6000),
    };
    recentMoveRef.current = move;
    setRecentMove(move);
  }

  async function undoCategoryMove() {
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
      // Restore in-place so loaded pagination is preserved
      setProducts((prev) => {
        if (active.wasRemovedByFilter) {
          if (prev.some((item) => item.id === active.product.id)) return prev;
          const copy = [...prev];
          copy.splice(
            Math.min(active.previousIndex, copy.length),
            0,
            active.product,
          );
          return copy;
        }
        return prev.map((item) =>
          item.id === active.product.id ? active.product : item,
        );
      });
      if (active.wasRemovedByFilter) {
        setTotal((prev) => prev + 1);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo deshacer el cambio de categoría.",
      );
    }
  }

  function clearFilters() {
    setQueryInput("");
    updateUrl({
      q: "",
      supermarket: "",
      categoryId: "",
      onlyPromos: false,
    });
  }

  const activeCategoryName = matchedCategory?.name ?? null;
  const activeSecondaryFiltersCount =
    (activeCategoryName ? 1 : 0) + (sort !== "unit_price" ? 1 : 0);
  const hasActiveFilters = Boolean(
    queryInput.trim() || supermarket || activeCategoryName || onlyPromos,
  );
  const remainingCount = Math.max(0, total - products.length);
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Comparador de precios de supermercados</h1>
      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>

      <section
        aria-label="Buscar y filtrar productos"
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div className="relative">
          <input
            ref={searchInputRef}
            type="text"
            inputMode="search"
            aria-label="Buscar producto, marca o categoría"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && queryInput) {
                setQueryInput("");
                updateUrl({ q: "" });
              }
            }}
            placeholder="Buscar producto, marca o categoría..."
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-500 transition focus:border-slate-900 focus:bg-white"
          />
          {queryInput ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                setQueryInput("");
                updateUrl({ q: "" });
                searchInputRef.current?.focus();
              }}
              className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-r-xl text-base font-medium text-slate-500 transition hover:text-slate-900"
            >
              ×
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 sm:inline-flex"
            >
              /
            </kbd>
          )}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filtrar por supermercado"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-0.5"
            >
              {(
                [
                  { value: "", label: "Todos" },
                  { value: "mercadona", label: "Mercadona" },
                  { value: "lidl", label: "Lidl" },
                ] as const
              ).map((option) => (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={supermarket === option.value}
                  onClick={() => updateUrl({ supermarket: option.value })}
                  className={`min-h-10 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition active:translate-y-px sm:min-h-7 sm:py-1 ${
                    supermarket === option.value
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-700 hover:text-slate-900"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={onlyPromos}
              onClick={() => updateUrl({ onlyPromos: !onlyPromos })}
              className={`min-h-11 cursor-pointer rounded-full px-3.5 py-2 text-xs font-semibold transition active:translate-y-px sm:min-h-8 sm:py-1 ${
                onlyPromos
                  ? "bg-red-600 text-white"
                  : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              }`}
            >
              {onlyPromos ? "Solo ofertas ✓" : "Solo ofertas"}
            </button>

            <button
              type="button"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:hidden"
            >
              <span>Filtros y orden</span>
              {activeSecondaryFiltersCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1 text-[11px] font-semibold tabular-nums text-accent-deep">
                  {activeSecondaryFiltersCount}
                </span>
              )}
            </button>
          </div>

          {!mobileFiltersOpen && activeSecondaryFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
              {activeCategoryName && (
                <button
                  type="button"
                  aria-label={`Quitar filtro de categoría: ${activeCategoryName}`}
                  onClick={() => updateUrl({ categoryId: "" })}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-deep"
                >
                  <span>Categoría: {activeCategoryName}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              {sort !== "unit_price" && (
                <button
                  type="button"
                  aria-label="Restablecer orden por €/kg o €/L"
                  onClick={() => updateUrl({ sort: "unit_price" })}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <span>Orden: {SORT_LABELS[sort]}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          )}

          <div
            className={`${
              mobileFiltersOpen ? "grid" : "hidden"
            } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:flex lg:items-center`}
          >
            <CategoryCombobox
              categories={categories}
              value={matchedCategory ? matchedCategory.id : null}
              onChange={(nextId) =>
                updateUrl({ categoryId: nextId !== null ? String(nextId) : "" })
              }
              placeholder="Todas las categorías"
              ariaLabel="Filtrar por categoría"
              allowAllOption
              showCounts
              includeParentOption
              error={categoriesError}
              onRetryLoad={() => setCatReloadTick((v) => v + 1)}
              className="lg:w-56"
            />

            <div className="relative lg:w-64">
              <select
                aria-label="Ordenar productos"
                value={sort}
                onChange={(e) =>
                  updateUrl({ sort: e.target.value as SortMode })
                }
                className="min-h-11 w-full appearance-none rounded-xl border border-slate-300 bg-white py-2 pr-8 pl-3 text-xs font-medium text-slate-700 sm:min-h-9"
              >
                {(Object.entries(SORT_LABELS) as Array<[SortMode, string]>).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      Ordenar por: {label}
                    </option>
                  ),
                )}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </section>

      <div
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500"
      >
        <span className="tabular-nums">
          {initialLoading
            ? "Buscando productos..."
            : isFetching
              ? "Actualizando resultados..."
              : products.length < total
                ? `Mostrando ${products.length} de ${total} productos`
                : `${total} producto${total === 1 ? "" : "s"} encontrados`}
          {!initialLoading && (
            <span className="sm:hidden"> · {SORT_SHORT_LABELS[sort]}</span>
          )}
        </span>

        {hasActiveFilters && !initialLoading && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-11 cursor-pointer items-center px-1 font-semibold text-accent-deep underline decoration-dotted underline-offset-2 transition hover:text-accent sm:min-h-0"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">
                No se pudieron cargar los productos
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Comprueba tu conexión a internet o vuelve a intentarlo en unos
                segundos.
              </p>
              {isDev && (
                <p className="mt-2 text-xs text-amber-800">
                  Entorno local: revisa{" "}
                  <code className="font-mono">DATABASE_URL</code> en{" "}
                  <code className="font-mono">.env.local</code> y ejecuta{" "}
                  <code className="font-mono">
                    pnpm db:push &amp;&amp; pnpm sync
                  </code>{" "}
                  ({error}).
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setReloadTick((v) => v + 1)}
              className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 sm:min-h-9"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}

      {initialLoading && products.length === 0 && (
        <section
          aria-hidden="true"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4"
        >
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-3.5"
            >
              <div>
                <div className="h-3.5 w-20 animate-pulse rounded bg-slate-100" />
                <div className="mt-2 h-28 w-full animate-pulse rounded-xl bg-slate-100 sm:h-32" />
                <div className="mt-2.5 space-y-1.5">
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2.5">
                <div className="space-y-1.5">
                  <div className="h-5 w-14 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-12 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-9 w-16 animate-pulse rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </section>
      )}

      {!initialLoading && !error && products.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          {hasActiveFilters ? (
            <>
              <p className="text-sm text-slate-600">
                No hay productos que coincidan con los filtros actuales.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:min-h-9"
              >
                Limpiar filtros
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Aún no hay productos sincronizados en el catálogo.
              </p>
              <Link
                href="/gestion"
                className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:min-h-9"
              >
                Ir a Gestión
              </Link>
            </>
          )}
        </div>
      )}

      {products.length > 0 && (
        <>
          <h2 className="sr-only">Resultados del comparador</h2>
          <section
            className={`grid grid-cols-2 gap-2.5 transition-opacity sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 ${
              isFetching ? "opacity-60" : "opacity-100"
            }`}
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categories={categories}
                categoriesError={categoriesError}
                onRetryCategories={() => setCatReloadTick((v) => v + 1)}
                onFilterCategory={(catId) =>
                  updateUrl({ categoryId: String(catId) })
                }
                onToggleList={handleToggleList}
                onChangeCategory={handleChangeCategory}
              />
            ))}
          </section>

          {remainingCount > 0 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore || isFetching}
                onClick={() => void handleLoadMore()}
                className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold tabular-nums text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                {loadingMore
                  ? "Cargando..."
                  : `Cargar ${Math.min(PAGE_STEP, remainingCount)} más (${remainingCount} restantes)`}
              </button>
            </div>
          )}
        </>
      )}

      {showBackToSearch && !pendingRemoval && !recentMove && !actionError && (
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            searchInputRef.current?.focus();
          }}
          className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 sm:hidden"
        >
          <span aria-hidden="true">↑</span>
          <span>Buscar</span>
        </button>
      )}

      {(pendingRemoval || recentMove || actionError) && (
        <div className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 space-y-2 sm:right-6 sm:bottom-6 sm:left-auto sm:w-full sm:max-w-md">
          {pendingRemoval && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white shadow-xs"
            >
              <span className="truncate">
                Quitado de la lista:{" "}
                <strong className="font-semibold">
                  {pendingRemoval.productName}
                </strong>
              </span>
              <button
                type="button"
                onClick={undoListRemoval}
                className="min-h-9 shrink-0 cursor-pointer rounded-lg bg-white/15 px-3 py-1.5 font-semibold text-white transition hover:bg-white/25"
              >
                Deshacer
              </button>
            </div>
          )}

          {recentMove && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white shadow-xs"
            >
              <span className="truncate">
                Movido a{" "}
                <strong className="font-semibold">
                  {recentMove.categoryName}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => void undoCategoryMove()}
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
