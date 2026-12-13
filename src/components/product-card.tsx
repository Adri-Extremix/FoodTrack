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
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [busyCategory, setBusyCategory] = useState(false);
  const [expandedTitle, setExpandedTitle] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  const meta = SUPERMARKET_META[product.supermarket];
  const unitLabel = formatUnitPrice(product.unitPrice, product.unitType);
  const promoUntilLabel = product.isPromo
    ? formatShortDate(product.promoValidUntil)
    : null;
  const showImage =
    Boolean(product.imageUrl) && failedImageUrl !== product.imageUrl;
  const hasStatusRow =
    product.isPromo || product.isEstimated || product.purchaseCount > 0;
  const menuId = `product-card-menu-${product.id}`;

  // Measure whether the 2-line clamp actually overflows so short titles stay plain text
  useEffect(() => {
    const el = titleRef.current;
    if (!el || expandedTitle) return;
    setIsClamped(el.scrollHeight > el.clientHeight + 1);
  }, [product.name, expandedTitle]);

  // Close the secondary actions menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function closeCategoryEditor() {
    setEditingCategory(false);
    setCardError(null);
    requestAnimationFrame(() => {
      menuTriggerRef.current?.focus();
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
      closeCategoryEditor();
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : "No se pudo guardar la categoría",
      );
    } finally {
      setBusyCategory(false);
    }
  }

  return (
    <article className="group relative flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-xs transition hover:border-slate-300 sm:p-3.5">
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between gap-1.5">
          <SupermarketMark supermarket={product.supermarket} />

          <div ref={menuContainerRef} className="relative">
            <button
              ref={menuTriggerRef}
              type="button"
              aria-label={`Más opciones para ${product.name}`}
              aria-haspopup="menu"
              aria-controls={menuId}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="-mr-1.5 -my-1 inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:min-h-8 sm:min-w-8"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="currentColor"
                className="h-4 w-4"
              >
                <circle cx="3" cy="8" r="1.35" />
                <circle cx="8" cy="8" r="1.35" />
                <circle cx="13" cy="8" r="1.35" />
              </svg>
            </button>

            {menuOpen && (
              <div
                id={menuId}
                role="menu"
                aria-label={`Opciones de ${product.name}`}
                className="absolute top-10 right-0 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs sm:top-8"
              >
                <div className="border-b border-slate-100 px-2.5 py-1.5">
                  <p className="truncate text-[11px] font-medium text-slate-600">
                    {product.categoryName}
                  </p>
                  {product.categorySource === "manual" && (
                    <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      Categoría manual
                    </span>
                  )}
                </div>

                <div className="mt-1 space-y-0.5">
                  {onFilterCategory && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onFilterCategory(product.categoryId);
                      }}
                      className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-0"
                    >
                      <span>Filtrar por categoría</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setCardError(null);
                      setEditingCategory(true);
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-0"
                  >
                    <span>Cambiar categoría</span>
                  </button>

                  {product.productUrl && (
                    <a
                      href={product.productUrl}
                      target="_blank"
                      rel="noreferrer"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-10 w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-0"
                    >
                      <span>Ver en {meta.label}</span>
                      <span aria-hidden="true" className="text-slate-500">
                        ↗
                      </span>
                      <span className="sr-only">
                        {" "}
                        (abre en una nueva pestaña)
                      </span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          className={`mt-1.5 flex h-28 items-center justify-center overflow-hidden rounded-xl sm:h-32 ${
            showImage && product.imageUrl
              ? "bg-white"
              : "border border-slate-100 bg-slate-50"
          }`}
        >
          {showImage && product.imageUrl ? (
            // Standard img avoids Vercel Image Optimization limits for external supermarket thumbnails
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt=""
              loading="lazy"
              onError={() => setFailedImageUrl(product.imageUrl)}
              className="max-h-full max-w-full object-contain p-1 transition-transform duration-200 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <span
              aria-hidden="true"
              className="text-sm font-semibold text-slate-500"
            >
              {meta.label.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        {hasStatusRow && (
          <div className="mt-2 flex flex-wrap items-start gap-1">
            {product.isPromo && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                {promoUntilLabel ? `Oferta · ${promoUntilLabel}` : "Oferta"}
              </span>
            )}
            {product.isEstimated && <EstimatedBadge />}
            {product.purchaseCount > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                ×{product.purchaseCount}
              </span>
            )}
          </div>
        )}

        <h3
          ref={titleRef}
          title={product.name}
          className={`${hasStatusRow ? "mt-1.5" : "mt-2.5"} text-sm font-semibold leading-snug text-slate-900 ${
            expandedTitle ? "" : "line-clamp-2"
          }`}
        >
          {isClamped || expandedTitle ? (
            <button
              type="button"
              aria-expanded={expandedTitle}
              onClick={() => setExpandedTitle((v) => !v)}
              className={`cursor-pointer text-left hover:text-slate-700 ${
                expandedTitle ? "" : "line-clamp-2"
              }`}
            >
              {product.name}
            </button>
          ) : (
            product.name
          )}
        </h3>

        {product.packagingText && (
          <p className="mt-1 truncate text-xs text-slate-500">
            {product.packagingText}
          </p>
        )}
      </div>

      {editingCategory && (
        <div
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              closeCategoryEditor();
            }
          }}
          className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600">
              {product.categorySource === "manual"
                ? "Categoría manual:"
                : "Mover a categoría:"}
            </span>
            <button
              type="button"
              onClick={closeCategoryEditor}
              className="inline-flex min-h-8 shrink-0 cursor-pointer items-center rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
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
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {cardError}
        </p>
      )}

      <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
            <span className="text-base font-bold leading-tight text-slate-900 sm:text-lg">
              {formatEuro(product.effectivePrice)}
            </span>
            {product.isPromo &&
              product.regularPrice !== null &&
              product.regularPrice !== product.effectivePrice && (
                <span className="text-[11px] text-slate-500 line-through">
                  {formatEuro(product.regularPrice)}
                </span>
              )}
          </div>
          {unitLabel && (
            <p className="mt-0.5 truncate text-xs font-semibold tabular-nums text-accent-deep">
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
          className={`min-h-10 shrink-0 cursor-pointer rounded-xl px-2.5 py-2 text-xs font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9 sm:px-3 ${
            product.inShoppingList
              ? "border border-accent-border bg-accent-soft text-accent-deep hover:bg-[#fae4dc]"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {busyList
            ? "…"
            : product.inShoppingList
              ? "En lista ✓"
              : "+ Lista"}
        </button>
      </div>
    </article>
  );
}
