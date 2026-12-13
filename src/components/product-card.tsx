"use client";

import { useEffect, useRef, useState } from "react";
import { CategoryCombobox } from "./category-combobox";
import { EstimatedBadge } from "./estimated-badge";
import {
  formatEuro,
  formatShortDate,
  formatUnitPrice,
  SUPERMARKET_META,
  type CategoryOption,
  type ProductListItem,
} from "./formatters";
import { SupermarketMark } from "./supermarket-mark";

interface ProductCardProps {
  product: ProductListItem;
  categories: CategoryOption[];
  categoriesError?: string | null;
  onRetryCategories?: () => void;
  onFilterCategory?: (categoryId: number) => void;
  onToggleList: (product: ProductListItem) => Promise<void>;
  onChangeCategory: (
    product: ProductListItem,
    categoryId: number,
  ) => Promise<void>;
}

export function ProductCard({
  product,
  categories,
  categoriesError = null,
  onRetryCategories,
  onFilterCategory,
  onToggleList,
  onChangeCategory,
}: ProductCardProps) {
  const [busyList, setBusyList] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [busyCategory, setBusyCategory] = useState(false);
  const [expandedTitle, setExpandedTitle] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);

  const meta = SUPERMARKET_META[product.supermarket];
  const unitLabel = formatUnitPrice(product.unitPrice, product.unitType);
  const promoUntilLabel = product.isPromo
    ? formatShortDate(product.promoValidUntil)
    : null;
  const showImage =
    Boolean(product.imageUrl) && failedImageUrl !== product.imageUrl;

  const showBrand =
    Boolean(product.brand?.trim()) &&
    !product.name
      .toLowerCase()
      .includes((product.brand ?? "").trim().toLowerCase());

  useEffect(() => {
    const el = titleRef.current;
    if (!el || expandedTitle) return;
    setIsClamped(el.scrollHeight > el.clientHeight + 1);
  }, [product.name, expandedTitle]);

  function closeCategoryEditor() {
    setEditingCategory(false);
    setCardError(null);
    requestAnimationFrame(() => {
      editButtonRef.current?.focus();
    });
  }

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

  async function handleCategorySelect(nextCategoryId: number | null) {
    if (nextCategoryId === null || nextCategoryId === product.categoryId) {
      closeCategoryEditor();
      return;
    }
    setBusyCategory(true);
    setCardError(null);
    try {
      await onChangeCategory(product, nextCategoryId);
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
              alt=""
              loading="lazy"
              onError={() => setFailedImageUrl(product.imageUrl)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span
              aria-hidden="true"
              className="text-xs font-semibold text-slate-500"
            >
              {meta.label.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <SupermarketMark supermarket={product.supermarket} />
            {product.isPromo && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                {promoUntilLabel
                  ? `Oferta · hasta ${promoUntilLabel}`
                  : "Oferta"}
              </span>
            )}
            {product.isEstimated && <EstimatedBadge />}
            {product.purchaseCount > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Comprado ×{product.purchaseCount}
              </span>
            )}
          </div>

          {showBrand && (
            <p className="text-[11px] font-medium text-slate-500">
              {product.brand}
            </p>
          )}

          <h3
            ref={titleRef}
            className={`text-sm font-semibold leading-snug text-slate-900 ${
              expandedTitle ? "" : "line-clamp-2"
            }`}
          >
            {product.name}
          </h3>
          {(isClamped || expandedTitle) && (
            <button
              type="button"
              aria-expanded={expandedTitle}
              onClick={() => setExpandedTitle((v) => !v)}
              className="mt-0.5 inline-flex min-h-9 cursor-pointer items-center text-[11px] font-medium text-accent-deep hover:underline sm:min-h-0"
            >
              {expandedTitle ? "Ver menos" : "Ver nombre completo"}
            </button>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            {product.packagingText && <span>{product.packagingText}</span>}
            {product.packagingText && <span aria-hidden="true">·</span>}
            {onFilterCategory ? (
              <button
                type="button"
                onClick={() => onFilterCategory(product.categoryId)}
                className="inline-flex min-h-10 cursor-pointer items-center text-left text-slate-700 underline decoration-dotted underline-offset-2 transition hover:text-slate-900 sm:min-h-0"
                title={`Filtrar por ${product.categoryName}`}
              >
                {product.categoryName}
              </button>
            ) : (
              <span>{product.categoryName}</span>
            )}
            {product.categorySource === "manual" && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                Manual
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
            <button
              ref={editButtonRef}
              type="button"
              aria-expanded={editingCategory}
              aria-label={`Recategorizar ${product.name}`}
              onClick={() => {
                setCardError(null);
                setEditingCategory((v) => !v);
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-0 sm:px-1 sm:text-[11px]"
            >
              Editar categoría
            </button>
            {product.productUrl && (
              <a
                href={product.productUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-0.5 rounded-lg px-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-0 sm:px-1 sm:text-[11px]"
              >
                <span>Tienda</span>
                <span aria-hidden="true">↗</span>
                <span className="sr-only">
                  {" "}
                  Ver {product.name} en {meta.label} (abre en una nueva pestaña)
                </span>
              </a>
            )}
          </div>
        </div>
      </div>

      {editingCategory && (
        <div
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              closeCategoryEditor();
            }
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">
              {product.categorySource === "manual"
                ? "Categoría manual (se conserva en actualizaciones):"
                : "Mover a categoría (se conservará en futuras actualizaciones):"}
            </span>
            <button
              type="button"
              onClick={closeCategoryEditor}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 sm:min-h-0"
            >
              Cancelar
            </button>
          </div>
          <CategoryCombobox
            categories={categories}
            value={product.categoryId}
            onChange={(id) => void handleCategorySelect(id)}
            placeholder="Elegir categoría..."
            ariaLabel={`Categoría para ${product.name}`}
            disabled={busyCategory}
            error={categoriesError}
            onRetryLoad={onRetryCategories}
          />
        </div>
      )}

      {cardError && (
        <p role="alert" className="text-xs font-medium text-red-700">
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
          aria-label={
            product.inShoppingList
              ? `Quitar ${product.name} de la lista`
              : `Añadir ${product.name} a la lista`
          }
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
