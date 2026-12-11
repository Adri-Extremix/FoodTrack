"use client";

import { useState } from "react";
import {
  formatEuro,
  formatUnitPrice,
  SUPERMARKET_META,
  type CategoryOption,
  type ProductListItem,
} from "./formatters";

interface ProductCardProps {
  product: ProductListItem;
  categories: CategoryOption[];
  onToggleList: (product: ProductListItem) => Promise<void>;
  onChangeCategory: (productId: string, categoryId: number) => Promise<void>;
}

export function ProductCard({
  product,
  categories,
  onToggleList,
  onChangeCategory,
}: ProductCardProps) {
  const [busyList, setBusyList] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [busyCategory, setBusyCategory] = useState(false);

  const meta = SUPERMARKET_META[product.supermarket];
  const unitLabel = formatUnitPrice(product.unitPrice, product.unitType);

  async function handleListClick() {
    setBusyList(true);
    try {
      await onToggleList(product);
    } finally {
      setBusyList(false);
    }
  }

  async function handleCategorySelect(nextCategoryId: number) {
    setBusyCategory(true);
    try {
      await onChangeCategory(product.id, nextCategoryId);
      setEditingCategory(false);
    } finally {
      setBusyCategory(false);
    }
  }

  return (
    <article className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300">
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-center">
          {product.imageUrl ? (
            // Standard img avoids Vercel Image Optimization limits for external supermarket thumbnails
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span className="text-xs font-semibold text-slate-400">
              {meta.label.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
            {product.isPromo && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                Oferta
              </span>
            )}
            {product.isEstimated && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Estimado
              </span>
            )}
            {product.purchaseCount > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Comprado ×{product.purchaseCount}
              </span>
            )}
          </div>

          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
            {product.productUrl ? (
              <a
                href={product.productUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                {product.name}
              </a>
            ) : (
              product.name
            )}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            {product.packagingText && <span>{product.packagingText}</span>}
            <span>·</span>
            <button
              type="button"
              onClick={() => setEditingCategory((v) => !v)}
              className="underline decoration-dotted hover:text-slate-800"
              title="Cambiar categoría manualmente"
            >
              {product.categoryName}
              {product.categorySource === "manual" ? " ✓" : ""}
            </button>
          </div>
        </div>
      </div>

      {editingCategory && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Mover a categoría (se bloqueará como manual):
          </label>
          <select
            disabled={busyCategory}
            defaultValue={product.categoryId}
            onChange={(e) => {
              const id = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(id)) {
                void handleCategorySelect(id);
              }
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex items-end justify-between border-t border-slate-100 pt-2.5">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-slate-900">
              {formatEuro(product.effectivePrice)}
            </span>
            {product.isPromo &&
              product.regularPrice !== null &&
              product.regularPrice !== product.effectivePrice && (
                <span className="text-xs text-slate-400 line-through">
                  {formatEuro(product.regularPrice)}
                </span>
              )}
          </div>
          {unitLabel && (
            <p className="text-xs font-semibold text-emerald-700">{unitLabel}</p>
          )}
        </div>

        <button
          type="button"
          disabled={busyList}
          onClick={handleListClick}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
            product.inShoppingList
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {product.inShoppingList ? "En lista ✓" : "+ Lista"}
        </button>
      </div>
    </article>
  );
}
