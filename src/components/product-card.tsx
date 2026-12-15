"use client";

import { useEffect, useRef, useState } from "react";
import { prefetchZoomImage } from "@/lib/product-image";
import { CategoryCombobox } from "./category-combobox";
import { CompareScaleIcon } from "./compare-scale-icon";
import { EstimatedBadge } from "./estimated-badge";
import {
  formatEuro,
  formatShortDate,
  formatUnitPrice,
  SUPERMARKET_META,
  type CategoryOption,
  type ProductListItem,
} from "./formatters";
import { ProductImageLightbox } from "./product-image-lightbox";
import { SupermarketMark } from "./supermarket-mark";

interface ProductCardProps {
  product: ProductListItem;
  categories: CategoryOption[];
  categoriesError?: string | null;
  onRetryCategories?: () => void;
  onFilterCategory?: (categoryId: number) => void;
  inCompare?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (product: ProductListItem) => void;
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
  inCompare = false,
  compareDisabled = false,
  onToggleCompare,
  onToggleList,
  onChangeCategory,
}: ProductCardProps) {
  const [busyList, setBusyList] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAlignLeft, setMenuAlignLeft] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);
  const [busyCategory, setBusyCategory] = useState(false);
  const [expandedTitle, setExpandedTitle] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const imageButtonRef = useRef<HTMLButtonElement>(null);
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
    <article
      className={`group relative flex min-w-0 flex-col justify-between rounded-2xl border bg-surface p-3 shadow-xs transition sm:p-3.5 ${
        inCompare
          ? "border-accent-border ring-1 ring-inset ring-accent-border/60"
          : "border-line hover:border-line-strong"
      }`}
    >
      <div className="flex min-w-0 flex-col">
        <div
          ref={menuContainerRef}
          className="relative flex items-center justify-between gap-1.5"
        >
          <SupermarketMark supermarket={product.supermarket} />

          <button
            ref={menuTriggerRef}
            type="button"
            aria-label={`Más opciones para ${product.name}`}
            aria-haspopup="menu"
            aria-controls={menuId}
            aria-expanded={menuOpen}
            onClick={() => {
              if (!menuOpen) {
                const rect = menuTriggerRef.current?.getBoundingClientRect();
                setMenuAlignLeft(Boolean(rect && rect.right - 208 < 16));
              }
              setMenuOpen((v) => !v);
            }}
            className="-mr-1.5 -my-1 inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-hover hover:text-ink sm:min-h-8 sm:min-w-8"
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
              className={`absolute top-10 z-20 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-1.5 shadow-xs dark:border-line-strong sm:top-8 ${
                menuAlignLeft ? "left-0" : "right-0"
              }`}
            >
              <div className="border-b border-line-hairline px-2.5 py-1.5">
                <p
                  className="truncate text-[11px] font-medium text-ink-secondary"
                  title={
                    product.parentCategoryName
                      ? `${product.parentCategoryName} · ${product.categoryName}`
                      : product.categoryName
                  }
                >
                  {product.parentCategoryName
                    ? `${product.parentCategoryName} · ${product.categoryName}`
                    : product.categoryName}
                </p>
                {product.categorySource === "manual" && (
                  <span className="mt-0.5 inline-block rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                    Categoría manual
                  </span>
                )}
              </div>

              <div className="mt-1 space-y-0.5">
                {onToggleCompare && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={compareDisabled && !inCompare}
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleCompare(product);
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                  >
                    <span>
                      {inCompare
                        ? "Quitar de comparativa"
                        : "Añadir a comparativa"}
                    </span>
                  </button>
                )}

                {onFilterCategory && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onFilterCategory(product.categoryId);
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-0"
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
                  className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-0"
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
                    className="flex min-h-10 w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-0"
                  >
                    <span>Ver en {meta.label}</span>
                    <span aria-hidden="true" className="text-ink-muted">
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

        {showImage && product.imageUrl ? (
          <button
            ref={imageButtonRef}
            type="button"
            onPointerDown={() => {
              if (product.imageUrl) prefetchZoomImage(product.imageUrl);
            }}
            onClick={() => setLightboxOpen(true)}
            aria-label={`Ampliar imagen de ${product.name}`}
            className="mt-1.5 flex h-28 w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-xl bg-packshot-stage dark:ring-1 dark:ring-inset dark:ring-black/10 sm:h-32"
          >
            {/* Standard img avoids Vercel Image Optimization limits for external supermarket thumbnails */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.imageUrl}
              alt=""
              loading="lazy"
              onError={() => setFailedImageUrl(product.imageUrl)}
              className="max-h-full max-w-full object-contain p-1 transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none dark:mix-blend-multiply"
            />
          </button>
        ) : (
          <div className="mt-1.5 flex h-28 items-center justify-center overflow-hidden rounded-xl border border-line-hairline bg-surface-recessed sm:h-32">
            <span
              aria-hidden="true"
              className="text-sm font-semibold text-ink-muted"
            >
              {meta.label.slice(0, 2).toUpperCase()}
            </span>
          </div>
        )}

        {hasStatusRow && (
          <div className="mt-2 flex flex-wrap items-start gap-1">
            {product.isPromo && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/80 dark:text-red-300 dark:ring-1 dark:ring-inset dark:ring-red-800/60">
                {promoUntilLabel ? `Oferta · ${promoUntilLabel}` : "Oferta"}
              </span>
            )}
            {product.isEstimated && <EstimatedBadge />}
            {product.purchaseCount > 0 && (
              <span
                title={`Comprado ${product.purchaseCount} ${product.purchaseCount === 1 ? "vez" : "veces"}`}
                aria-label={`Comprado ${product.purchaseCount} ${product.purchaseCount === 1 ? "vez" : "veces"}`}
                className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary"
              >
                Comprado ×{product.purchaseCount}
              </span>
            )}
          </div>
        )}

        <h3
          ref={titleRef}
          title={product.name}
          className={`${hasStatusRow ? "mt-1.5" : "mt-2.5"} text-sm font-semibold leading-snug text-ink ${
            expandedTitle ? "" : "line-clamp-2"
          }`}
        >
          {isClamped || expandedTitle ? (
            <button
              type="button"
              aria-expanded={expandedTitle}
              onClick={() => setExpandedTitle((v) => !v)}
              className={`cursor-pointer text-left hover:text-ink-secondary ${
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
          <p className="mt-1 truncate text-xs text-ink-muted">
            {product.packagingText}
          </p>
        )}
      </div>

      {editingCategory && (
        <>
          <div
            aria-hidden="true"
            onClick={closeCategoryEditor}
            className="fixed inset-0 z-40 bg-backdrop sm:hidden"
          />
          <div
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                closeCategoryEditor();
              }
            }}
            className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 rounded-2xl border border-line bg-surface p-3.5 shadow-xs dark:border-line-strong sm:static sm:mt-2.5 sm:rounded-xl sm:bg-surface-recessed sm:p-2.5"
          >
            <p className="mb-1 truncate text-xs font-semibold text-ink sm:hidden">
              {product.name}
            </p>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-secondary">
                {product.categorySource === "manual"
                  ? "Categoría manual:"
                  : "Mover a categoría:"}
              </span>
              <button
                type="button"
                onClick={closeCategoryEditor}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg px-2.5 py-1 text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-8 sm:px-2 sm:text-[11px]"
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
        </>
      )}

      {cardError && (
        <p
          role="alert"
          className="mt-2 text-xs font-medium text-red-700 dark:text-red-400"
        >
          {cardError}
        </p>
      )}

      <div className="mt-3 space-y-2.5 border-t border-line-hairline pt-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
            <span className="text-base font-bold leading-tight text-ink sm:text-lg">
              {formatEuro(product.effectivePrice)}
            </span>
            {product.isPromo &&
              product.regularPrice !== null &&
              product.regularPrice !== product.effectivePrice && (
                <span className="text-[11px] text-ink-muted line-through">
                  {formatEuro(product.regularPrice)}
                </span>
              )}
          </div>
          {unitLabel && (
            <p className="mt-0.5 text-xs font-semibold tabular-nums text-accent-deep sm:truncate">
              {unitLabel}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          {onToggleCompare && (
            <button
              type="button"
              aria-pressed={inCompare}
              disabled={compareDisabled && !inCompare}
              aria-label={
                inCompare
                  ? `Quitar ${product.name} de la comparativa`
                  : `Añadir ${product.name} a la comparativa`
              }
              onClick={() => onToggleCompare(product)}
              className={`inline-flex min-h-9 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-8 sm:px-2.5 ${
                inCompare
                  ? "border-accent-border bg-accent-soft/75 font-semibold text-accent-deep hover:bg-accent-soft"
                  : "border-line bg-transparent font-medium text-ink-secondary hover:border-line-strong hover:bg-surface-hover/60 hover:text-ink active:bg-surface-hover"
              }`}
            >
              <CompareScaleIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {inCompare ? "Comparando" : "Comparar"}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={busyList}
            title={
              product.inShoppingList
                ? "Quitar de la lista"
                : "Añadir a la lista"
            }
            aria-label={
              product.inShoppingList
                ? `Quitar ${product.name} de la lista`
                : `Añadir ${product.name} a la lista`
            }
            onClick={handleListClick}
            className={`ml-auto inline-flex min-h-9 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 ${
              product.inShoppingList
                ? "border-accent-border bg-accent-soft text-accent-deep hover:bg-accent-soft-hover"
                : "border-control-card-border bg-control-card text-control-card-ink hover:border-control-card-hover hover:bg-control-card-hover"
            }`}
          >
            {busyList ? (
              <span>…</span>
            ) : product.inShoppingList ? (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5 shrink-0"
                >
                  <path d="M3.25 8.5 6.5 11.75 12.75 4.5" />
                </svg>
                <span className="hidden sm:inline">En lista</span>
              </>
            ) : (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  className="h-4 w-4 shrink-0"
                >
                  <path d="M8 3.25v9.5" />
                  <path d="M3.25 8h9.5" />
                </svg>
                <span className="hidden sm:inline">Lista</span>
              </>
            )}
          </button>
        </div>
      </div>
      {lightboxOpen && showImage && product.imageUrl && (
        <ProductImageLightbox
          imageUrl={product.imageUrl}
          name={product.name}
          supermarket={product.supermarket}
          packagingText={product.packagingText}
          effectivePrice={product.effectivePrice}
          regularPrice={product.regularPrice}
          isPromo={product.isPromo}
          unitLabel={unitLabel}
          productUrl={product.productUrl}
          onClose={() => {
            setLightboxOpen(false);
            requestAnimationFrame(() => {
              imageButtonRef.current?.focus();
            });
          }}
        />
      )}
    </article>
  );
}
