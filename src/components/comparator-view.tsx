"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CategoryOptions } from "./category-options";
import type { CategoryOption, ProductListItem } from "./formatters";
import { notifyShoppingListChanged } from "./list-sync";
import { ProductCard } from "./product-card";

type SortMode = "unit_price" | "price" | "frequent" | "recent" | "name";
type SupermarketFilter = "" | "mercadona" | "lidl";

const VALID_SORTS = new Set<SortMode>([
  "unit_price",
  "price",
  "frequent",
  "recent",
  "name",
]);
const PAGE_STEP = 60;
const MAX_LIMIT = 150;

function parseSort(value: string | null): SortMode {
  return value && VALID_SORTS.has(value as SortMode)
    ? (value as SortMode)
    : "unit_price";
}

function parseSupermarket(value: string | null): SupermarketFilter {
  return value === "mercadona" || value === "lidl" ? value : "";
}

export function ComparatorView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Single source of truth: URL searchParams drive filters so logo/tab/Back resets cleanly
  const urlQuery = searchParams.get("q")?.trim() ?? "";
  const supermarket = parseSupermarket(searchParams.get("supermarket"));
  const categoryId = searchParams.get("categoryId") ?? "";
  const onlyPromos = searchParams.get("onlyPromos") === "true";
  const sort = parseSort(searchParams.get("sort"));

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  const [limit, setLimit] = useState(PAGE_STEP);
  const [reloadTick, setReloadTick] = useState(0);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync controlled input when URL changes externally (e.g., logo click or browser Back)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQueryInput(urlQuery);
    setLimit(PAGE_STEP);
  }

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
        router.replace(nextStr ? `/comparador?${nextStr}` : "/comparador", {
          scroll: false,
        });
      }
    },
    [router, searchParams],
  );

  // Debounce user typing into URL query param without fighting external URL resets
  useEffect(() => {
    const trimmed = queryInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
      setLimit(PAGE_STEP);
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
          : Promise.reject(new Error("Error cargando categorías")),
      )
      .then((data: { items?: CategoryOption[] }) => {
        if (!cancelled) {
          setCategories(data.items ?? []);
        }
      })
      .catch(() => {
        // Categories load error surfaces via the products request if DB is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (urlQuery) params.set("q", urlQuery);
    if (supermarket) params.set("supermarket", supermarket);
    if (categoryId) params.set("categoryId", categoryId);
    if (onlyPromos) params.set("onlyPromos", "true");
    params.set("sort", sort);
    params.set("limit", String(limit));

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
        setProducts(data.items ?? []);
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
  }, [urlQuery, supermarket, categoryId, onlyPromos, sort, limit, reloadTick]);

  async function handleToggleList(product: ProductListItem) {
    if (product.inShoppingList && product.shoppingListItemId) {
      const res = await fetch(
        `/api/shopping-list/${product.shoppingListItemId}`,
        {
          method: "DELETE",
        },
      );
      if (!res.ok) {
        throw new Error("No se pudo quitar de la lista. Inténtalo de nuevo.");
      }
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, inShoppingList: false, shoppingListItemId: null }
            : item,
        ),
      );
      notifyShoppingListChanged();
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
    notifyShoppingListChanged();
  }

  async function handleChangeCategory(
    productId: string,
    nextCategoryId: number,
  ) {
    const res = await fetch(`/api/products/${productId}/category`, {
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
    setProducts((prev) =>
      prev.map((item) =>
        item.id === productId
          ? {
              ...item,
              categoryId: updated.categoryId,
              categoryName: updated.categoryName,
              categorySlug: updated.categorySlug,
              categorySource: "manual",
            }
          : item,
      ),
    );
  }

  function clearFilters() {
    setQueryInput("");
    setLimit(PAGE_STEP);
    router.replace("/comparador", { scroll: false });
  }

  const hasActiveFilters = Boolean(
    queryInput.trim() || supermarket || categoryId || onlyPromos,
  );
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Comparador de precios de supermercados</h1>

      <section
        aria-label="Buscar y filtrar productos"
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div>
          <input
            type="search"
            aria-label="Buscar producto, marca o categoría"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Buscar producto, marca o categoría..."
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 transition focus:border-slate-900 focus:bg-white"
          />
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filtrar por supermercado"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1"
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
                  onClick={() => {
                    setLimit(PAGE_STEP);
                    updateUrl({ supermarket: option.value });
                  }}
                  className={`min-h-9 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition active:translate-y-px sm:min-h-7 sm:py-1 ${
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
              onClick={() => {
                setLimit(PAGE_STEP);
                updateUrl({ onlyPromos: !onlyPromos });
              }}
              className={`min-h-11 cursor-pointer rounded-full px-3.5 py-2 text-xs font-semibold transition active:translate-y-px sm:min-h-8 sm:py-1 ${
                onlyPromos
                  ? "bg-red-600 text-white"
                  : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              }`}
            >
              {onlyPromos ? "Solo ofertas ✓" : "Solo ofertas"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
            <select
              aria-label="Filtrar por categoría"
              value={categoryId}
              onChange={(e) => {
                setLimit(PAGE_STEP);
                updateUrl({ categoryId: e.target.value });
              }}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 sm:min-h-9 lg:w-52"
            >
              <option value="">Todas las categorías</option>
              <CategoryOptions
                categories={categories}
                showCounts
                includeParentOption
              />
            </select>

            <select
              aria-label="Ordenar productos"
              value={sort}
              onChange={(e) => updateUrl({ sort: e.target.value as SortMode })}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 sm:min-h-9 lg:w-64"
            >
              <option value="unit_price">
                Ordenar por: €/kg o €/L (más barato)
              </option>
              <option value="price">Ordenar por: Precio total</option>
              <option value="frequent">Ordenar por: Más frecuentes</option>
              <option value="recent">Ordenar por: Últimos comprados</option>
              <option value="name">Ordenar por: Nombre (A-Z)</option>
            </select>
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
                  <code className="font-mono">pnpm db:push &amp;&amp; pnpm sync</code>{" "}
                  ({error}).
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setReloadTick((v) => v + 1)}
              className="min-h-10 shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 sm:min-h-9"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}

      {initialLoading && products.length === 0 && (
        <section
          aria-hidden="true"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex gap-3">
                <div className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2 py-0.5">
                  <div className="h-4 w-20 animate-pulse rounded-full bg-slate-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
              <div className="flex items-end justify-between border-t border-slate-100 pt-2.5">
                <div className="space-y-1.5">
                  <div className="h-5 w-16 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-12 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-9 w-20 animate-pulse rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </section>
      )}

      {!initialLoading && !error && products.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            No hay productos que coincidan con los filtros actuales.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:min-h-9"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {products.length > 0 && (
        <>
          <section
            className={`grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${
              isFetching ? "opacity-60" : "opacity-100"
            }`}
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categories={categories}
                onToggleList={handleToggleList}
                onChangeCategory={handleChangeCategory}
              />
            ))}
          </section>

          {products.length < total && limit < MAX_LIMIT && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={isFetching}
                onClick={() =>
                  setLimit((prev) => Math.min(prev + PAGE_STEP, MAX_LIMIT))
                }
                className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                {isFetching ? "Cargando..." : "Cargar más productos"}
              </button>
            </div>
          )}

          {products.length < total && limit >= MAX_LIMIT && (
            <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-600">
              Mostrando los primeros {MAX_LIMIT} de {total} resultados. Afina tu
              búsqueda o elige una categoría para ver más.
            </p>
          )}
        </>
      )}
    </div>
  );
}
