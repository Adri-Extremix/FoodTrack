"use client";

import { useEffect, useState } from "react";
import type { CategoryOption, ProductListItem } from "./formatters";
import { ProductCard } from "./product-card";

type SortMode = "unit_price" | "price" | "frequent" | "recent" | "name";

export function ComparatorView() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [supermarket, setSupermarket] = useState<"" | "mercadona" | "lidl">("");
  const [categoryId, setCategoryId] = useState("");
  const [onlyPromos, setOnlyPromos] = useState(false);
  const [sort, setSort] = useState<SortMode>("unit_price");

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Error cargando categorías"))))
      .then((data: { items?: CategoryOption[] }) => {
        if (!cancelled) {
          setCategories(data.items ?? []);
        }
      })
      .catch(() => {
        // Categories load error will also surface via products request if DB is not connected
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (supermarket) params.set("supermarket", supermarket);
    if (categoryId) params.set("categoryId", categoryId);
    if (onlyPromos) params.set("onlyPromos", "true");
    params.set("sort", sort);

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: ProductListItem[];
          total?: number;
          error?: string;
        };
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
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [debouncedQuery, supermarket, categoryId, onlyPromos, sort]);

  async function handleToggleList(product: ProductListItem) {
    if (product.inShoppingList && product.shoppingListItemId) {
      const res = await fetch(`/api/shopping-list/${product.shoppingListItemId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === product.id
              ? { ...item, inShoppingList: false, shoppingListItemId: null }
              : item,
          ),
        );
      }
      return;
    }

    const res = await fetch("/api/shopping-list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    if (res.ok) {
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
    }
  }

  async function handleChangeCategory(productId: string, nextCategoryId: number) {
    const res = await fetch(`/api/products/${productId}/category`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId: nextCategoryId }),
    });
    if (res.ok) {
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
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar producto, marca o categoría (ej. cerveza, tomate, leche)..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => setSupermarket(option.value)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                supermarket === option.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {option.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOnlyPromos((v) => !v)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              onlyPromos
                ? "bg-red-600 text-white"
                : "bg-red-50 text-red-700 hover:bg-red-100"
            }`}
          >
            Solo ofertas
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.productCount})
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="unit_price">Ordenar por: €/kg o €/L (más barato)</option>
            <option value="price">Ordenar por: Precio total</option>
            <option value="frequent">Ordenar por: Más frecuentes</option>
            <option value="recent">Ordenar por: Últimos comprados</option>
            <option value="name">Ordenar por: Nombre (A-Z)</option>
          </select>
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          {loading
            ? "Buscando..."
            : `${total} producto${total === 1 ? "" : "s"} encontrados`}
        </span>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Base de datos no conectada todavía</p>
          <p className="mt-1 text-xs text-amber-800">{error}</p>
          <p className="mt-2 text-xs text-amber-800">
            Configura <code className="font-mono">DATABASE_URL</code> en{" "}
            <code className="font-mono">.env.local</code> y ejecuta{" "}
            <code className="font-mono">pnpm db:push &amp;&amp; pnpm sync</code>.
          </p>
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay productos que coincidan con los filtros actuales.
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}
