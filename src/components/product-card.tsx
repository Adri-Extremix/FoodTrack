"use client";

import { useState } from "react";
import { CategoryOptions } from "./category-options";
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
  const [showEstimateInfo, setShowEstimateInfo] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  const meta = SUPERMARKET_META[product.supermarket];
  const unitLabel = formatUnitPrice(product.unitPrice, product.unitType);
  const showImage =
    Boolean(product.imageUrl) && failedImageUrl !== product.imageUrl;

  async function handleListClick() {
    setBusyList(true);
    setCardError(null);
    try {
      await onToggleList(product);
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : "No se pudo actualizar la lista",
      );
    } finally {
      setBusyList(false);
    }
  }

  async function handleCategorySelect(nextCategoryId: number) {
    setBusyCategory(true);
    setCardError(null);
    try {
      await onChangeCategory(product.id, nextCategoryId);
      setEditingCategory(false);
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : "No se pudo guardar la categoría",
      );
    } finally {
      setBusyCategory(false);
    }
  }

  return (
    <article className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300">
      <div className="flex gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
          {showImage && product.imageUrl ? (
            // Standard img avoids Vercel Image Optimization limits for external supermarket thumbnails
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              onError={() => setFailedImageUrl(product.imageUrl)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span className="text-xs font-semibold text-slate-500">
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
              <button
                type="button"
                aria-expanded={showEstimateInfo}
                onClick={() => setShowEstimateInfo((v) => !v)}
                className="cursor-pointer rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-200"
              >
                Estimado ?
              </button>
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
                className="inline-flex items-baseline gap-1 hover:underline"
              >
                <span>{product.name}</span>
                <span aria-hidden="true" className="text-[11px] text-slate-500">
                  ↗
                </span>
                <span className="sr-only"> (abre en una nueva pestaña)</span>
              </a>
            ) : (
              product.name
            )}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            {product.packagingText && <span>{product.packagingText}</span>}
            {product.packagingText && <span aria-hidden="true">·</span>}
            <button
              type="button"
              aria-expanded={editingCategory}
              onClick={() => {
                setCardError(null);
                setEditingCategory((v) => !v);
              }}
              className="inline-flex min-h-11 cursor-pointer items-center py-1 text-slate-600 underline decoration-dotted underline-offset-2 transition hover:text-slate-900 sm:min-h-0 sm:py-0.5"
              title={
                product.categorySource === "manual"
                  ? "Categoría asignada manualmente (pulsa para cambiar)"
                  : "Cambiar categoría manualmente"
              }
            >
              {product.categoryName}
              {product.categorySource === "manual" ? " ✓" : ""}
            </button>
          </div>
        </div>
      </div>

      {showEstimateInfo && product.isEstimated && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Precio habitual estimado tras finalizar una oferta semanal.
        </p>
      )}

      {editingCategory && (
        <div
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setEditingCategory(false);
              setCardError(null);
            }
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={`cat-${product.id}`}
              className="text-xs font-medium text-slate-600"
            >
              {product.categorySource === "manual"
                ? "Categoría manual (se conserva en actualizaciones):"
                : "Mover a categoría (se conservará en futuras actualizaciones):"}
            </label>
            <button
              type="button"
              onClick={() => {
                setEditingCategory(false);
                setCardError(null);
              }}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 sm:min-h-0"
            >
              Cancelar
            </button>
          </div>
          <select
            id={`cat-${product.id}`}
            aria-label={`Categoría para ${product.name}`}
            disabled={busyCategory}
            defaultValue={product.categoryId}
            onChange={(e) => {
              const id = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(id)) {
                void handleCategorySelect(id);
              }
            }}
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:min-h-9"
          >
            <CategoryOptions categories={categories} />
          </select>
        </div>
      )}

      {cardError && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {cardError}
        </p>
      )}

      <div className="flex items-end justify-between border-t border-slate-100 pt-2.5">
        <div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg font-bold text-slate-900">
              {formatEuro(product.effectivePrice)}
            </span>
            {product.isPromo &&
              product.regularPrice !== null &&
              product.regularPrice !== product.effectivePrice && (
                <span className="text-xs text-slate-500 line-through">
                  {formatEuro(product.regularPrice)}
                </span>
              )}
          </div>
          {unitLabel && (
            <p className="text-xs font-semibold tabular-nums text-accent-deep">
              {unitLabel}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={busyList}
          onClick={handleListClick}
          className={`min-h-11 shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9 ${
            product.inShoppingList
              ? "border border-accent-border bg-accent-soft text-accent-deep hover:bg-[#fae4dc]"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {busyList
            ? "Guardando..."
            : product.inShoppingList
              ? "En lista ✓"
              : "+ Lista"}
        </button>
      </div>
    </article>
  );
}
