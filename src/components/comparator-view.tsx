"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MAX_COMPARE_PRODUCTS } from "@/domain/comparison";
import { CategoryCombobox } from "./category-combobox";
import { CompareModal } from "./compare-modal";
import {
  getServerCompareSelectionSnapshot,
  readCompareSelection,
  subscribeCompareSelection,
  toCompareSelectionItem,
  toggleCompareItem,
  writeCompareSelection,
} from "./compare-selection";
import { CompareTray } from "./compare-tray";
import { ComparatorLaunchpad } from "./comparator-launchpad";
import { FoodTrackLoader } from "./foodtrack-loader";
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
import { ErrorToast, ToastStack, UndoToast } from "./toast";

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
const DISCOVERY_LIMIT = 8;

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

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
  const browseAll = searchParams.get("all") === "true";
  const sort = parseSort(searchParams.get("sort"));

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [catReloadTick, setCatReloadTick] = useState(0);

  const [allCategories, setAllCategories] = useState<CategoryOption[]>([]);
  const [filterCategories, setFilterCategories] = useState<CategoryOption[]>(
    [],
  );
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [frequentProducts, setFrequentProducts] = useState<ProductListItem[]>(
    [],
  );
  const [frequentTotal, setFrequentTotal] = useState(0);
  const [promoProducts, setPromoProducts] = useState<ProductListItem[]>([]);
  const [promoTotal, setPromoTotal] = useState(0);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [pendingRemoval, setPendingRemoval] =
    useState<PendingListRemoval | null>(null);
  const [recentMove, setRecentMove] = useState<RecentCategoryMove | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const compareItems = useSyncExternalStore(
    subscribeCompareSelection,
    readCompareSelection,
    getServerCompareSelectionSnapshot,
  );
  const [compareOpen, setCompareOpen] = useState(false);
  const [listStateOverrides, setListStateOverrides] = useState<
    Record<
      string,
      { inShoppingList: boolean; shoppingListItemId: string | null }
    >
  >({});

  const searchSectionRef = useRef<HTMLElement>(null);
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
    const el = searchSectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowBackToTop(
          !entry.isIntersecting && entry.boundingClientRect.bottom < 0,
        );
      },
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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

  const updateUrl = useCallback(
    (patch: {
      q?: string;
      supermarket?: SupermarketFilter;
      categoryId?: string;
      onlyPromos?: boolean;
      sort?: SortMode;
      all?: boolean;
    }) => {
      const next = new URLSearchParams(searchParams.toString());

      if (patch.q !== undefined) {
        if (patch.q.trim()) {
          next.set("q", patch.q.trim());
          next.delete("all");
        } else {
          next.delete("q");
        }
      }
      if (patch.supermarket !== undefined) {
        if (patch.supermarket) next.set("supermarket", patch.supermarket);
        else next.delete("supermarket");
      }
      if (patch.categoryId !== undefined) {
        if (patch.categoryId) {
          next.set("categoryId", patch.categoryId);
          next.delete("all");
        } else {
          next.delete("categoryId");
        }
      }
      if (patch.onlyPromos !== undefined) {
        if (patch.onlyPromos) {
          next.set("onlyPromos", "true");
          next.delete("all");
        } else {
          next.delete("onlyPromos");
        }
      }
      if (patch.sort !== undefined) {
        if (patch.sort !== "unit_price") {
          next.set("sort", patch.sort);
          next.delete("all");
        } else {
          next.delete("sort");
        }
      }
      if (patch.all !== undefined) {
        if (patch.all) next.set("all", "true");
        else next.delete("all");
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
    if (compareOpen) return;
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
  }, [compareOpen]);

  useEffect(() => {
    const trimmed = queryInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
      updateUrl({ q: trimmed });
    }, 250);
    return () => clearTimeout(timer);
  }, [queryInput, urlQuery, updateUrl]);

  // Load full category tree once for manual category reassignment in ProductCard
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
          setAllCategories(data.items ?? []);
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

  // Load context-aware category counts (scoped to supermarket / active promos) for filters & top categories
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (supermarket) params.set("supermarket", supermarket);
    if (onlyPromos) params.set("onlyPromos", "true");
    const qs = params.toString();

    fetch(qs ? `/api/categories?${qs}` : "/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: CategoryOption[] } | null) => {
        if (!cancelled && data?.items) {
          setFilterCategories(data.items);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [supermarket, onlyPromos, reloadTick, catReloadTick]);

  const activeCategories =
    filterCategories.length > 0 ? filterCategories : allCategories;

  // Validate categoryId against loaded categories to prevent contradictory filter counts
  const parsedCategoryNum = rawCategoryId
    ? Number.parseInt(rawCategoryId, 10)
    : null;
  const matchedCategory =
    parsedCategoryNum !== null && Number.isFinite(parsedCategoryNum)
      ? (allCategories.find((c) => c.id === parsedCategoryNum) ?? null)
      : null;
  const effectiveCategoryId =
    categoriesLoaded && rawCategoryId && !matchedCategory ? "" : rawCategoryId;

  const isDiscoveryMode =
    !urlQuery &&
    !supermarket &&
    !effectiveCategoryId &&
    !onlyPromos &&
    sort === "unit_price" &&
    !browseAll;

  const topPurchasedCategories = useMemo(() => {
    return activeCategories
      .filter(
        (cat) => (cat.purchaseCount ?? 0) > 0 && cat.productCount > 0,
      )
      .sort(
        (a, b) =>
          (b.purchaseCount ?? 0) - (a.purchaseCount ?? 0) ||
          b.productCount - a.productCount,
      )
      .slice(0, 8);
  }, [activeCategories]);

  const suggestedCategories = useMemo(() => {
    const normalized = normalizeForMatch(queryInput);
    if (normalized.length < 2) return [];
    const tokens = normalized.split(/\s+/).filter(Boolean);
    return activeCategories
      .filter((cat) => {
        if (cat.productCount <= 0) return false;
        const normName = normalizeForMatch(cat.name);
        return tokens.every((t) => normName.includes(t));
      })
      .sort((a, b) => {
        const aStarts = normalizeForMatch(a.name).startsWith(normalized) ? 0 : 1;
        const bStarts = normalizeForMatch(b.name).startsWith(normalized) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return b.productCount - a.productCount;
      })
      .slice(0, 4);
  }, [activeCategories, queryInput]);

  // Fetch discovery landing blocks (Habituales + Ofertas activas) when no search/category/promo filter is active
  useEffect(() => {
    if (!isDiscoveryMode) return;

    const controller = new AbortController();
    setDiscoveryLoading(true);

    const freqParams = new URLSearchParams({
      onlyFrequent: "true",
      sort: "frequent",
      limit: String(DISCOVERY_LIMIT),
      offset: "0",
    });
    const promoParams = new URLSearchParams({
      onlyPromos: "true",
      sort: "unit_price",
      limit: String(DISCOVERY_LIMIT),
      offset: "0",
    });
    if (supermarket) {
      freqParams.set("supermarket", supermarket);
      promoParams.set("supermarket", supermarket);
    }

    Promise.all([
      fetch(`/api/products?${freqParams.toString()}`, {
        signal: controller.signal,
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("No se pudieron cargar los habituales")))),
      fetch(`/api/products?${promoParams.toString()}`, {
        signal: controller.signal,
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("No se pudieron cargar las ofertas")))),
    ])
      .then(
        ([freqData, promoData]: [
          { items?: ProductListItem[]; total?: number },
          { items?: ProductListItem[]; total?: number },
        ]) => {
          const reconcile = (items: ProductListItem[]) =>
            items.map((item) =>
              isProductPendingDelete(item.id)
                ? { ...item, inShoppingList: false, shoppingListItemId: null }
                : item,
            );
          setFrequentProducts(reconcile(freqData.items ?? []));
          setFrequentTotal(freqData.total ?? 0);
          setPromoProducts(reconcile(promoData.items ?? []));
          setPromoTotal(promoData.total ?? 0);
          setError(null);
        },
      )
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Error desconocido");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDiscoveryLoading(false);
          setInitialLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isDiscoveryMode, supermarket, reloadTick]);

  useEffect(() => {
    if (isDiscoveryMode) return;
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
  }, [
    isDiscoveryMode,
    urlQuery,
    supermarket,
    effectiveCategoryId,
    onlyPromos,
    sort,
    reloadTick,
  ]);

  const updateAllProductLists = useCallback(
    (updater: (prev: ProductListItem[]) => ProductListItem[]) => {
      setProducts(updater);
      setFrequentProducts(updater);
      setPromoProducts(updater);
    },
    [],
  );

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
              const nextOverrides: Record<
                string,
                { inShoppingList: boolean; shoppingListItemId: string | null }
              > = {};
              for (const [prodId, listId] of byProduct.entries()) {
                nextOverrides[prodId] = {
                  inShoppingList: true,
                  shoppingListItemId: listId,
                };
              }
              setListStateOverrides(nextOverrides);
              updateAllProductLists((prev) =>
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
  }, [updateAllProductLists]);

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
      setListStateOverrides((prev) => ({
        ...prev,
        [target.productId]: {
          inShoppingList: true,
          shoppingListItemId: target.shoppingListItemId,
        },
      }));
      updateAllProductLists((prev) =>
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
      setListStateOverrides((prev) => ({
        ...prev,
        [product.id]: {
          inShoppingList: false,
          shoppingListItemId: null,
        },
      }));
      updateAllProductLists((prev) =>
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
    const nextItemId = data.item?.id ?? null;
    setListStateOverrides((prev) => ({
      ...prev,
      [product.id]: {
        inShoppingList: true,
        shoppingListItemId: nextItemId,
      },
    }));
    updateAllProductLists((prev) =>
      prev.map((item) =>
        item.id === product.id
          ? {
              ...item,
              inShoppingList: true,
              shoppingListItemId: nextItemId,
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
    setListStateOverrides((prev) => ({
      ...prev,
      [active.productId]: {
        inShoppingList: true,
        shoppingListItemId: active.shoppingListItemId,
      },
    }));
    updateAllProductLists((prev) =>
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
    const targetCatMeta = allCategories.find((c) => c.id === updated.categoryId);
    const matchesActiveFilter =
      !matchedCategory ||
      updated.categoryId === matchedCategory.id ||
      targetCatMeta?.parentId === matchedCategory.id;

    updateAllProductLists((prev) => {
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
      sort: "unit_price",
      all: false,
    });
  }

  const compareIdSet = useMemo(
    () => new Set(compareItems.map((item) => item.id)),
    [compareItems],
  );
  const compareIsFull = compareItems.length >= MAX_COMPARE_PRODUCTS;

  const handleToggleCompare = useCallback(
    (product: ProductListItem) => {
      setActionError(null);
      const result = toggleCompareItem(
        compareItems,
        toCompareSelectionItem(product),
      );
      if (result.status === "full") {
        setActionError(
          `Puedes comparar hasta ${MAX_COMPARE_PRODUCTS} productos a la vez.`,
        );
        return;
      }
      writeCompareSelection(result.next);
      setLiveStatus(
        result.status === "added"
          ? `${product.name} añadido a la comparativa`
          : `${product.name} quitado de la comparativa`,
      );
    },
    [compareItems],
  );

  const handleRemoveCompare = useCallback(
    (productId: string) => {
      writeCompareSelection(
        compareItems.filter((item) => item.id !== productId),
      );
    },
    [compareItems],
  );

  const handleClearCompare = useCallback(() => {
    writeCompareSelection([]);
    setCompareOpen(false);
    setLiveStatus("Comparativa vaciada");
  }, []);

  const activeCategoryName = matchedCategory?.name ?? null;
  const activeSecondaryFiltersCount =
    (activeCategoryName ? 1 : 0) + (sort !== "unit_price" ? 1 : 0);
  const hasActiveFilters = Boolean(
    queryInput.trim() || supermarket || activeCategoryName || onlyPromos,
  );
  const remainingCount = Math.max(0, total - products.length);
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div
      className={`space-y-5 ${compareItems.length > 0 ? "pb-28 sm:pb-24" : ""}`}
    >
      <h1 className="sr-only">Comparador de precios de supermercados</h1>
      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>

      <section
        ref={searchSectionRef}
        aria-label="Buscar y filtrar productos"
        className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-xs"
      >
        <div className="relative">
          <input
            ref={searchInputRef}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            aria-label="Buscar producto, marca o categoría"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                searchInputRef.current?.blur();
                return;
              }
              if (e.key === "Escape" && queryInput) {
                setQueryInput("");
                updateUrl({ q: "" });
              }
            }}
            placeholder="Buscar producto, marca o categoría..."
            className="min-h-11 w-full rounded-xl border border-line-strong bg-surface-recessed py-2.5 pr-11 pl-3.5 text-sm text-ink placeholder:text-ink-muted transition focus:border-line-focus focus:bg-surface dark:focus:bg-surface-recessed"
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
              className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-r-xl text-base font-medium text-ink-muted transition hover:text-ink"
            >
              ×
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center rounded border border-line-strong bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-muted sm:inline-flex"
            >
              /
            </kbd>
          )}
        </div>

        {suggestedCategories.length > 0 && (
          <div
            aria-label="Categorías sugeridas"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-[11px] font-medium text-ink-muted">
              Ir a categoría:
            </span>
            {suggestedCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setQueryInput("");
                  updateUrl({ q: "", categoryId: String(cat.id) });
                }}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-deep transition hover:bg-accent-soft-hover"
              >
                <span>{cat.name}</span>
                <span className="text-[11px] tabular-nums opacity-75">
                  {cat.productCount}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filtrar por supermercado"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-surface-muted p-0.5"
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
                      ? "bg-control-primary text-control-primary-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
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
                  : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950"
              }`}
            >
              {onlyPromos ? "Solo ofertas ✓" : "Solo ofertas"}
            </button>

            <button
              type="button"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink-secondary transition hover:bg-surface-hover sm:hidden"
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
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-secondary"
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
              categories={activeCategories}
              value={matchedCategory ? matchedCategory.id : null}
              onChange={(nextId) =>
                updateUrl({ categoryId: nextId !== null ? String(nextId) : "" })
              }
              placeholder="Todas las categorías"
              ariaLabel="Filtrar por categoría"
              allowAllOption
              showCounts
              includeParentOption
              hideEmpty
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
                className="min-h-11 w-full appearance-none rounded-xl border border-line-strong bg-surface py-2 pr-8 pl-3 text-xs font-medium text-ink sm:min-h-9"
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
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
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

      {!isDiscoveryMode && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink-muted"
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

          {(hasActiveFilters || browseAll) && !initialLoading && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-11 cursor-pointer items-center px-1 font-semibold text-accent-deep underline decoration-dotted underline-offset-2 transition hover:text-accent-deep-hover sm:min-h-0"
            >
              {hasActiveFilters ? "Limpiar filtros" : "Volver al inicio"}
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-200"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">
                No se pudieron cargar los productos
              </p>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                Comprueba tu conexión a internet o vuelve a intentarlo en unos
                segundos.
              </p>
              {isDev && (
                <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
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
              className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100 dark:hover:bg-amber-900 sm:min-h-9"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}

      {isDiscoveryMode && !error && (
        <div className="space-y-6">
          <ComparatorLaunchpad
            categories={activeCategories}
            promoTotal={promoTotal}
            frequentTotal={frequentTotal}
            loadingCounts={discoveryLoading}
            onOpenPromos={() => updateUrl({ onlyPromos: true })}
            onOpenFrequent={() => updateUrl({ sort: "frequent" })}
            onOpenSupermarket={(store) => updateUrl({ supermarket: store })}
            onOpenCategory={(catId) => updateUrl({ categoryId: String(catId) })}
          />

          {topPurchasedCategories.length > 0 && (
            <section aria-labelledby="top-categories-heading" className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 px-1">
                <h2
                  id="top-categories-heading"
                  className="text-base font-bold text-ink"
                >
                  Categorías que más compráis
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {topPurchasedCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateUrl({ categoryId: String(cat.id) })}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-xs transition hover:border-line-strong hover:bg-surface-hover"
                  >
                    <span>{cat.name}</span>
                    <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink-secondary">
                      {cat.productCount}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {discoveryLoading &&
            frequentProducts.length === 0 &&
            promoProducts.length === 0 && (
              <section
                aria-hidden="true"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4"
              >
                {Array.from({ length: 8 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-3 shadow-xs sm:p-3.5"
                  >
                    <div>
                      <div className="h-3.5 w-20 animate-pulse rounded bg-surface-muted" />
                      <div className="mt-2 h-28 w-full animate-pulse rounded-xl bg-surface-muted sm:h-32" />
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
                        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
                      </div>
                    </div>
                    <div className="mt-3 flex items-end justify-between border-t border-line-hairline pt-2.5">
                      <div className="h-5 w-14 animate-pulse rounded bg-surface-muted" />
                      <div className="h-9 w-16 animate-pulse rounded-xl bg-surface-muted" />
                    </div>
                  </div>
                ))}
              </section>
            )}

          {!discoveryLoading && frequentProducts.length > 0 && (
            <section aria-labelledby="frequent-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2
                  id="frequent-heading"
                  className="text-base font-bold text-ink"
                >
                  Tus habituales
                </h2>
                {frequentTotal > frequentProducts.length && (
                  <button
                    type="button"
                    onClick={() => updateUrl({ sort: "frequent" })}
                    className="inline-flex min-h-9 cursor-pointer items-center text-xs font-semibold text-accent-deep transition hover:text-accent-deep-hover"
                  >
                    Ver todos ({frequentTotal}) →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                {frequentProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categories={allCategories}
                    categoriesError={categoriesError}
                    onRetryCategories={() => setCatReloadTick((v) => v + 1)}
                    onFilterCategory={(catId) =>
                      updateUrl({ categoryId: String(catId) })
                    }
                    inCompare={compareIdSet.has(product.id)}
                    compareDisabled={compareIsFull}
                    onToggleCompare={handleToggleCompare}
                    onToggleList={handleToggleList}
                    onChangeCategory={handleChangeCategory}
                  />
                ))}
              </div>
            </section>
          )}

          {!discoveryLoading && promoProducts.length > 0 && (
            <section aria-labelledby="promos-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2
                  id="promos-heading"
                  className="text-base font-bold text-ink"
                >
                  Ofertas activas
                </h2>
                {promoTotal > promoProducts.length && (
                  <button
                    type="button"
                    onClick={() => updateUrl({ onlyPromos: true })}
                    className="inline-flex min-h-9 cursor-pointer items-center text-xs font-semibold text-accent-deep transition hover:text-accent-deep-hover"
                  >
                    Ver todas ({promoTotal}) →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                {promoProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categories={allCategories}
                    categoriesError={categoriesError}
                    onRetryCategories={() => setCatReloadTick((v) => v + 1)}
                    onFilterCategory={(catId) =>
                      updateUrl({ categoryId: String(catId) })
                    }
                    inCompare={compareIdSet.has(product.id)}
                    compareDisabled={compareIsFull}
                    onToggleCompare={handleToggleCompare}
                    onToggleList={handleToggleList}
                    onChangeCategory={handleChangeCategory}
                  />
                ))}
              </div>
            </section>
          )}

          {!discoveryLoading &&
            frequentProducts.length === 0 &&
            promoProducts.length === 0 && (
              <div className="rounded-2xl border border-line bg-surface p-8 text-center shadow-xs">
                <p className="text-sm font-medium text-ink">
                  Busca un producto o elige una categoría para comparar €/kg
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Tus habituales y categorías más compradas aparecerán aquí automáticamente a medida que tachéis productos en la lista.
                </p>
              </div>
            )}

          {!discoveryLoading && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => updateUrl({ all: true })}
                className="min-h-11 cursor-pointer rounded-xl border border-line-strong bg-surface px-5 py-2.5 text-xs font-semibold text-ink-secondary shadow-xs transition hover:bg-surface-hover"
              >
                Ver todo el catálogo
              </button>
            </div>
          )}
        </div>
      )}

      {!isDiscoveryMode && (initialLoading || isFetching) && products.length === 0 && (
        <FoodTrackLoader
          label="Buscando productos..."
          className="min-h-[42dvh]"
        />
      )}

      {!isDiscoveryMode &&
        !initialLoading &&
        !isFetching &&
        !error &&
        products.length === 0 && (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          {hasActiveFilters ? (
            <>
              <p className="text-sm text-ink-secondary">
                No hay productos que coincidan con los filtros actuales.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 min-h-11 cursor-pointer rounded-xl border border-line-strong bg-surface-recessed px-4 py-2 text-xs font-semibold text-ink-secondary transition hover:bg-surface-hover sm:min-h-9"
              >
                Limpiar filtros
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-secondary">
                Aún no hay productos sincronizados en el catálogo.
              </p>
              <Link
                href="/gestion"
                className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-control-primary px-4 py-2 text-xs font-semibold text-control-primary-ink transition hover:bg-control-primary-hover sm:min-h-9"
              >
                Ir a Gestión
              </Link>
            </>
          )}
        </div>
      )}

      {!isDiscoveryMode && products.length > 0 && (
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
                categories={allCategories}
                categoriesError={categoriesError}
                onRetryCategories={() => setCatReloadTick((v) => v + 1)}
                onFilterCategory={(catId) =>
                  updateUrl({ categoryId: String(catId) })
                }
                inCompare={compareIdSet.has(product.id)}
                compareDisabled={compareIsFull}
                onToggleCompare={handleToggleCompare}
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
                className="min-h-11 cursor-pointer rounded-xl border border-line-strong bg-surface px-5 py-2.5 text-xs font-semibold tabular-nums text-ink-secondary shadow-xs transition hover:bg-surface-hover disabled:opacity-50"
              >
                {loadingMore
                  ? "Cargando..."
                  : `Cargar ${Math.min(PAGE_STEP, remainingCount)} más (${remainingCount} restantes)`}
              </button>
            </div>
          )}
        </>
      )}

      <button
        type="button"
        aria-label="Volver arriba"
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        onClick={() => {
          const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({
            top: 0,
            behavior: prefersReduced ? "auto" : "smooth",
          });
        }}
        className={`fixed right-4 z-30 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line-strong/40 bg-control-primary text-control-primary-ink shadow-md transition-all will-change-transform hover:bg-control-primary-hover active:scale-95 motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:duration-150 sm:right-6 ${
          compareItems.length > 0
            ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))] sm:bottom-24"
            : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] sm:bottom-6"
        } ${
          showBackToTop
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100 duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            : "pointer-events-none translate-y-4 scale-75 opacity-0 duration-200 ease-in"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`h-5 w-5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:translate-y-0 ${
            showBackToTop ? "translate-y-0" : "translate-y-1"
          }`}
        >
          <path
            d="M10 15.5V4.5M10 4.5L5.25 9.25M10 4.5L14.75 9.25"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <CompareTray
        items={compareItems}
        onRemove={handleRemoveCompare}
        onClear={handleClearCompare}
        onOpenCompare={() => setCompareOpen(true)}
      />

      {compareOpen && (
        <CompareModal
          selectedItems={compareItems}
          listStateById={listStateOverrides}
          onRemove={handleRemoveCompare}
          onClear={handleClearCompare}
          onClose={() => setCompareOpen(false)}
          onToggleList={handleToggleList}
        />
      )}

      {(pendingRemoval || recentMove || actionError) && (
        <ToastStack offsetForTray={compareItems.length > 0}>
          {pendingRemoval && (
            <UndoToast onUndo={undoListRemoval}>
              Quitado de la lista:{" "}
              <strong className="font-semibold">
                {pendingRemoval.productName}
              </strong>
            </UndoToast>
          )}

          {recentMove && (
            <UndoToast onUndo={() => void undoCategoryMove()}>
              Movido a{" "}
              <strong className="font-semibold">
                {recentMove.categoryName}
              </strong>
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
