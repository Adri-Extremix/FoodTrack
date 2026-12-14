"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  analyzeComparison,
  MIN_COMPARE_PRODUCTS,
} from "@/domain/comparison";
import { prefetchZoomImage } from "@/lib/product-image";
import type { CompareSelectionItem } from "./compare-selection";
import { EstimatedBadge } from "./estimated-badge";
import {
  formatEuro,
  formatNormalizedQuantity,
  formatPercent,
  formatShortDate,
  formatShortDateTime,
  formatUnitLabel,
  formatUnitPrice,
  SUPERMARKET_META,
  type ComparedProductItem,
  type ProductListItem,
} from "./formatters";
import { isProductPendingDelete } from "./list-sync";
import { ProductImageLightbox } from "./product-image-lightbox";
import { SupermarketMark } from "./supermarket-mark";

interface CompareModalProps {
  selectedItems: CompareSelectionItem[];
  listStateById: Record<
    string,
    { inShoppingList: boolean; shoppingListItemId: string | null }
  >;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onClose: () => void;
  onToggleList: (product: ProductListItem) => Promise<void>;
}

function formatPromoWindow(
  fromIso: string | null,
  untilIso: string | null,
): string {
  const from = formatShortDate(fromIso);
  const until = formatShortDate(untilIso);
  if (from && until) return `Del ${from} al ${until}`;
  if (until) return `Hasta el ${until}`;
  if (from) return `Desde el ${from}`;
  return "Activa sin fecha de fin";
}

export function CompareModal({
  selectedItems,
  listStateById,
  onRemove,
  onClear,
  onClose,
  onToggleList,
}: CompareModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [fetchState, setFetchState] = useState<{
    requestKey: string;
    items: ComparedProductItem[];
    missingCount: number;
    error: string | null;
  }>({
    requestKey: "",
    items: [],
    missingCount: 0,
    error: null,
  });
  const [retryTick, setRetryTick] = useState(0);
  const [busyListId, setBusyListId] = useState<string | null>(null);
  const [listActionError, setListActionError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxProduct, setLightboxProduct] =
    useState<ComparedProductItem | null>(null);

  const idsKey = selectedItems.map((item) => item.id).join(",");
  const requestKey = idsKey ? `${idsKey}:${retryTick}` : "";
  const loading = Boolean(requestKey) && fetchState.requestKey !== requestKey;
  const missingCount =
    fetchState.requestKey === requestKey ? fetchState.missingCount : 0;
  const error = fetchState.requestKey === requestKey ? fetchState.error : null;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !lightboxProduct) {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, lightboxProduct]);

  useEffect(() => {
    if (!idsKey || !requestKey) {
      return;
    }

    const controller = new AbortController();

    fetch(`/api/products/compare?ids=${encodeURIComponent(idsKey)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        let data: {
          items?: ComparedProductItem[];
          missingIds?: string[];
          error?: string;
        } = {};
        try {
          data = (await res.json()) as typeof data;
        } catch {
          // Non-JSON error response
        }
        if (!res.ok) {
          throw new Error(
            data.error ?? "No se pudo cargar la comparativa de productos.",
          );
        }
        return data;
      })
      .then((data) => {
        const reconciled = (data.items ?? []).map((item) =>
          isProductPendingDelete(item.id)
            ? { ...item, inShoppingList: false, shoppingListItemId: null }
            : item,
        );
        setFetchState({
          requestKey,
          items: reconciled,
          missingCount: data.missingIds?.length ?? 0,
          error: null,
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setFetchState({
          requestKey,
          items: [],
          missingCount: 0,
          error:
            err instanceof Error
              ? err.message
              : "No se pudo cargar la comparativa.",
        });
      });

    return () => {
      controller.abort();
    };
  }, [idsKey, requestKey]);

  // Merge live shopping-list state from ComparatorView so toggling list updates immediately
  const syncedItems = useMemo(() => {
    const activeItems =
      fetchState.requestKey === requestKey ? fetchState.items : [];
    return activeItems.map((item) => {
      const override = listStateById[item.id];
      if (!override) return item;
      return {
        ...item,
        inShoppingList: override.inShoppingList,
        shoppingListItemId: override.shoppingListItemId,
      };
    });
  }, [fetchState, requestKey, listStateById]);

  const analysis = useMemo(
    () =>
      analyzeComparison(
        syncedItems.map((item) => ({
          id: item.id,
          effectivePrice: item.effectivePrice,
          regularPrice: item.regularPrice,
          isPromo: item.isPromo,
          unitPrice: item.unitPrice,
          unitType: item.unitType,
        })),
      ),
    [syncedItems],
  );

  async function handleListToggle(product: ComparedProductItem) {
    setBusyListId(product.id);
    setListActionError(null);
    try {
      await onToggleList(product);
    } catch (err) {
      setListActionError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la lista de la compra.",
      );
    } finally {
      setBusyListId(null);
    }
  }

  if (typeof document === "undefined") {
    return null;
  }

  const hasEnoughItems = selectedItems.length >= MIN_COMPARE_PRODUCTS;
  const distinctUnitText = analysis.distinctUnitTypes
    .map((u) => formatUnitLabel(u))
    .join(" y ");

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-backdrop sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-xs dark:border-line-strong sm:max-h-[88dvh] sm:rounded-2xl"
      >
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={titleId}
                className="text-base font-bold text-ink sm:text-lg"
              >
                Comparativa de productos
              </h2>

              {!loading &&
                !error &&
                analysis.unitComparisonStatus === "comparable" &&
                analysis.comparableUnitType && (
                  <span className="rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent-deep">
                    {analysis.maxUnitSavingsPercent &&
                    analysis.maxUnitSavingsPercent > 0
                      ? `Hasta un ${analysis.maxUnitSavingsPercent}% menos por ${formatUnitLabel(analysis.comparableUnitType)}`
                      : `Mismo precio por ${formatUnitLabel(analysis.comparableUnitType)}`}
                  </span>
                )}
            </div>

            {!loading &&
              !error &&
              analysis.unitComparisonStatus === "mixed_units" && (
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  Unidades distintas ({distinctUnitText}): el precio por unidad
                  no es comparable directamente; destacamos el menor precio
                  total.
                </p>
              )}

            {!loading &&
              !error &&
              analysis.unitComparisonStatus === "missing_units" && (
                <p className="mt-1 text-xs text-ink-secondary">
                  Algún producto no tiene peso o volumen normalizado; comparando
                  por precio total.
                </p>
              )}

            {!loading && !error && missingCount > 0 && (
              <p className="mt-1 text-xs text-ink-muted">
                {missingCount === 1
                  ? "1 producto seleccionado ya no existe en el catálogo."
                  : `${missingCount} productos seleccionados ya no existen en el catálogo.`}
              </p>
            )}

            {listActionError && (
              <p
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400"
              >
                {listActionError}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {selectedItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="min-h-10 cursor-pointer rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-9"
              >
                Vaciar
              </button>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Cerrar comparativa"
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface-recessed text-ink-secondary transition hover:bg-surface-hover hover:text-ink sm:min-h-9 sm:min-w-9"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                className="h-4 w-4"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {!hasEnoughItems ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">
                Necesitas al menos 2 productos para comparar
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Tu selección actual se mantiene guardada en la barra inferior
                para que sigas buscando.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 min-h-10 cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-accent-hover sm:min-h-9"
              >
                Seguir añadiendo productos
              </button>
            </div>
          ) : loading ? (
            <div className="p-4 sm:p-5" aria-busy="true">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {selectedItems.map((item) => (
                  <div key={item.id} className="space-y-2.5 p-2">
                    <div className="h-3.5 w-20 animate-pulse rounded bg-surface-muted" />
                    <div className="h-24 w-full animate-pulse rounded-xl bg-surface-muted" />
                    <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
                    <div className="h-6 w-24 animate-pulse rounded bg-surface-muted" />
                    <div className="h-4 w-20 animate-pulse rounded bg-surface-muted" />
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="p-6 text-center" role="alert">
              <p className="text-sm font-semibold text-ink">
                No se pudo cargar la comparativa
              </p>
              <p className="mt-1 text-xs text-ink-secondary">{error}</p>
              <button
                type="button"
                onClick={() => setRetryTick((v) => v + 1)}
                className="mt-4 min-h-10 cursor-pointer rounded-xl border border-line-strong bg-surface-recessed px-4 py-2 text-xs font-semibold text-ink transition hover:bg-surface-hover sm:min-h-9"
              >
                Reintentar
              </button>
            </div>
          ) : syncedItems.length < MIN_COMPARE_PRODUCTS ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">
                No hay suficientes productos disponibles para comparar
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Añade otro producto desde el buscador para ver la comparativa.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 min-h-10 cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-accent-hover sm:min-h-9"
              >
                Volver al buscador
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] table-fixed border-collapse text-left">
                <colgroup>
                  <col className="w-28 sm:w-40" />
                  {syncedItems.map((item) => (
                    <col key={item.id} className="min-w-[180px]" />
                  ))}
                </colgroup>

                <thead>
                  <tr className="align-top">
                    <th
                      scope="col"
                      className="sticky left-0 z-10 border-b border-line bg-surface px-3 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-muted sm:px-5 sm:py-4"
                    >
                      Producto
                    </th>
                    {syncedItems.map((product) => {
                      const meta = SUPERMARKET_META[product.supermarket];
                      const showImage =
                        Boolean(product.imageUrl) && !failedImages[product.id];
                      const isWinner =
                        analysis.byId[product.id]?.isBestUnitPrice ?? false;
                      const isBusy = busyListId === product.id;

                      return (
                        <th
                          key={product.id}
                          scope="col"
                          className={`border-b border-l border-line px-3 py-3 font-normal sm:px-4 sm:py-4 ${
                            isWinner ? "bg-accent-soft/45" : "bg-surface"
                          }`}
                        >
                          <div className="flex h-full flex-col justify-between gap-2.5">
                            <div>
                              <div className="flex items-center justify-between gap-1.5">
                                <SupermarketMark
                                  supermarket={product.supermarket}
                                />
                                <button
                                  type="button"
                                  onClick={() => onRemove(product.id)}
                                  aria-label={`Quitar ${product.name} de la comparativa`}
                                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-hover hover:text-ink"
                                >
                                  <svg
                                    aria-hidden="true"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.75"
                                    strokeLinecap="round"
                                    className="h-3.5 w-3.5"
                                  >
                                    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                                  </svg>
                                </button>
                              </div>

                              {showImage && product.imageUrl ? (
                                <button
                                  type="button"
                                  onPointerDown={() => {
                                    if (product.imageUrl) {
                                      prefetchZoomImage(product.imageUrl);
                                    }
                                  }}
                                  onClick={() => setLightboxProduct(product)}
                                  aria-label={`Ampliar imagen de ${product.name}`}
                                  className="mt-2 flex h-20 w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-xl bg-packshot-stage dark:ring-1 dark:ring-inset dark:ring-black/10 sm:h-24"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={product.imageUrl}
                                    alt=""
                                    className="max-h-full max-w-full object-contain p-1 dark:mix-blend-multiply"
                                    onError={() =>
                                      setFailedImages((prev) => ({
                                        ...prev,
                                        [product.id]: true,
                                      }))
                                    }
                                  />
                                </button>
                              ) : (
                                <div className="mt-2 flex h-20 w-full items-center justify-center rounded-xl border border-line-hairline bg-surface-recessed sm:h-24">
                                  <span
                                    aria-hidden="true"
                                    className="text-xs font-semibold text-ink-muted"
                                  >
                                    {meta.label.slice(0, 2).toUpperCase()}
                                  </span>
                                </div>
                              )}

                              <p className="mt-2 text-xs font-semibold leading-snug text-ink sm:text-sm">
                                {product.name}
                              </p>

                              {!product.isAvailable && (
                                <span className="mt-1 inline-block rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                                  No disponible
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleListToggle(product)}
                              aria-label={
                                product.inShoppingList
                                  ? `Quitar ${product.name} de la lista`
                                  : `Añadir ${product.name} a la lista`
                              }
                              className={`min-h-9 w-full cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${
                                product.inShoppingList
                                  ? "border-accent-border bg-accent-soft text-accent-deep hover:bg-accent-soft-hover"
                                  : "border-control-card-border bg-control-card text-control-card-ink hover:border-control-card-hover hover:bg-control-card-hover"
                              }`}
                            >
                              {isBusy
                                ? "…"
                                : product.inShoppingList
                                  ? "En lista ✓"
                                  : "+ Lista"}
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-line-hairline text-xs sm:text-[13px]">
                  {/* Unit price row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Precio / unidad
                    </th>
                    {syncedItems.map((product) => {
                      const metric = analysis.byId[product.id];
                      const unitLabel = formatUnitPrice(
                        product.unitPrice,
                        product.unitType,
                      );
                      const unitSuffix = product.unitType
                        ? formatUnitLabel(product.unitType)
                        : null;

                      return (
                        <td
                          key={product.id}
                          className={`border-l border-line-hairline px-3 py-3 align-top tabular-nums sm:px-4 sm:py-3.5 ${
                            metric?.isBestUnitPrice ? "bg-accent-soft/55" : ""
                          }`}
                        >
                          {unitLabel ? (
                            <div className="space-y-1">
                              <p
                                className={`text-sm font-bold sm:text-base ${
                                  metric?.isBestUnitPrice
                                    ? "text-accent-deep"
                                    : "text-ink"
                                }`}
                              >
                                {unitLabel}
                              </p>
                              {metric?.isBestUnitPrice && unitSuffix && (
                                <span className="inline-block rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-deep">
                                  Mejor €/{unitSuffix}
                                </span>
                              )}
                              {!metric?.isBestUnitPrice &&
                                metric?.unitPriceDeltaAmount !== null &&
                                metric?.unitPriceDeltaPercent !== null &&
                                unitSuffix && (
                                  <p className="text-[11px] font-medium text-ink-secondary">
                                    +{formatEuro(metric.unitPriceDeltaAmount)}/
                                    {unitSuffix} (
                                    {formatPercent(
                                      metric.unitPriceDeltaPercent,
                                    )}
                                    )
                                  </p>
                                )}
                            </div>
                          ) : (
                            <span className="text-ink-muted">
                              Sin dato de unidad
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Total price row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Precio total
                    </th>
                    {syncedItems.map((product) => {
                      const metric = analysis.byId[product.id];
                      const showUnitHighlight =
                        analysis.unitComparisonStatus !== "comparable" &&
                        metric?.isBestTotalPrice;

                      return (
                        <td
                          key={product.id}
                          className={`border-l border-line-hairline px-3 py-3 align-top tabular-nums sm:px-4 sm:py-3.5 ${
                            metric?.isBestUnitPrice || showUnitHighlight
                              ? "bg-accent-soft/35"
                              : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="text-sm font-bold text-ink sm:text-base">
                              {formatEuro(product.effectivePrice)}
                            </span>
                            {product.isPromo &&
                              product.regularPrice !== null &&
                              product.regularPrice !==
                                product.effectivePrice && (
                                <span className="text-[11px] text-ink-muted line-through">
                                  {formatEuro(product.regularPrice)}
                                </span>
                              )}
                            {metric?.promoDiscountPercent !== null &&
                              metric?.promoDiscountPercent > 0 && (
                                <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/80 dark:text-red-300 dark:ring-1 dark:ring-inset dark:ring-red-800/60">
                                  -{metric.promoDiscountPercent}%
                                </span>
                              )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {product.isEstimated && <EstimatedBadge />}
                            {metric?.isBestTotalPrice ? (
                              <span className="text-[11px] font-semibold text-accent-deep">
                                Envase más barato
                              </span>
                            ) : (
                              metric?.totalPriceDeltaAmount !== null &&
                              metric?.totalPriceDeltaPercent !== null && (
                                <span className="text-[11px] text-ink-muted">
                                  +{formatEuro(metric.totalPriceDeltaAmount)} (
                                  {formatPercent(metric.totalPriceDeltaPercent)}
                                  )
                                </span>
                              )
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Promo row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Oferta
                    </th>
                    {syncedItems.map((product) => (
                      <td
                        key={product.id}
                        className="border-l border-line-hairline px-3 py-3 align-top sm:px-4 sm:py-3.5"
                      >
                        {product.isPromo ? (
                          <div className="space-y-0.5">
                            <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/80 dark:text-red-300 dark:ring-1 dark:ring-inset dark:ring-red-800/60">
                              Oferta activa
                            </span>
                            <p className="text-[11px] text-ink-secondary">
                              {formatPromoWindow(
                                product.promoValidFrom,
                                product.promoValidUntil ?? null,
                              )}
                            </p>
                          </div>
                        ) : product.isEstimated ? (
                          <span className="text-amber-800 dark:text-amber-300">
                            Precio habitual estimado
                          </span>
                        ) : (
                          <span className="text-ink-muted">Sin oferta</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Price history row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Histórico
                    </th>
                    {syncedItems.map((product) => {
                      const hist = product.priceHistory;
                      const hasDelta =
                        hist.deltaAmount !== null &&
                        hist.deltaPercent !== null &&
                        hist.previousPrice !== null;
                      const hasRange =
                        hist.minPrice !== null &&
                        hist.maxPrice !== null &&
                        hist.minPrice !== hist.maxPrice;

                      return (
                        <td
                          key={product.id}
                          className="border-l border-line-hairline px-3 py-3 align-top tabular-nums sm:px-4 sm:py-3.5"
                        >
                          {hasDelta ? (
                            <div className="space-y-0.5">
                              <p
                                className={`font-semibold ${
                                  (hist.deltaAmount ?? 0) < 0
                                    ? "text-accent-deep"
                                    : "text-ink"
                                }`}
                              >
                                {(hist.deltaAmount ?? 0) < 0 ? "Bajó" : "Subió"}{" "}
                                {formatEuro(Math.abs(hist.deltaAmount ?? 0))} (
                                {formatPercent(hist.deltaPercent ?? 0)})
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                Antes {formatEuro(hist.previousPrice)}
                              </p>
                            </div>
                          ) : hist.entryCount > 0 ? (
                            <p className="text-ink-secondary">
                              Sin cambios recientes
                            </p>
                          ) : (
                            <p className="text-ink-muted">
                              Sin histórico previo
                            </p>
                          )}

                          {hasRange && (
                            <p className="mt-1 text-[11px] text-ink-muted">
                              Mín. {formatEuro(hist.minPrice)} · Máx.{" "}
                              {formatEuro(hist.maxPrice)}
                            </p>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Format / normalized quantity row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Formato
                    </th>
                    {syncedItems.map((product) => {
                      const normalized = formatNormalizedQuantity(
                        product.unitQuantity,
                        product.unitType,
                      );
                      const showPackaging =
                        Boolean(product.packagingText) &&
                        product.packagingText?.trim().toLowerCase() !==
                          normalized?.trim().toLowerCase();

                      return (
                        <td
                          key={product.id}
                          className="border-l border-line-hairline px-3 py-3 align-top tabular-nums sm:px-4 sm:py-3.5"
                        >
                          {normalized ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-ink">
                                {normalized}
                              </p>
                              {showPackaging && (
                                <p className="text-[11px] text-ink-muted">
                                  {product.packagingText}
                                </p>
                              )}
                            </div>
                          ) : product.packagingText ? (
                            <p className="text-ink-secondary">
                              {product.packagingText}
                            </p>
                          ) : (
                            <span className="text-ink-muted">Sin indicar</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Brand row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Marca
                    </th>
                    {syncedItems.map((product) => (
                      <td
                        key={product.id}
                        className="border-l border-line-hairline px-3 py-3 align-top sm:px-4 sm:py-3.5"
                      >
                        {product.brand ? (
                          <span className="font-medium text-ink">
                            {product.brand}
                          </span>
                        ) : (
                          <span className="text-ink-muted">Sin indicar</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Full category row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Categoría
                    </th>
                    {syncedItems.map((product) => (
                      <td
                        key={product.id}
                        className="border-l border-line-hairline px-3 py-3 align-top sm:px-4 sm:py-3.5"
                      >
                        <p className="text-ink-secondary">
                          {product.parentCategoryName
                            ? `${product.parentCategoryName} · ${product.categoryName}`
                            : product.categoryName}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* Household purchase history row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Tus compras
                    </th>
                    {syncedItems.map((product) => {
                      const lastDate = formatShortDate(product.lastPurchasedAt);
                      return (
                        <td
                          key={product.id}
                          className="border-l border-line-hairline px-3 py-3 align-top tabular-nums sm:px-4 sm:py-3.5"
                        >
                          {product.purchaseCount > 0 ? (
                            <div className="space-y-0.5">
                              <p className="font-medium text-ink">
                                {product.purchaseCount}{" "}
                                {product.purchaseCount === 1 ? "vez" : "veces"}
                              </p>
                              {lastDate && (
                                <p className="text-[11px] text-ink-muted">
                                  Última: {lastDate}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-ink-muted">Sin compras</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Freshness & store link row */}
                  <tr>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface px-3 py-3 font-semibold text-ink-secondary sm:px-5 sm:py-3.5"
                    >
                      Referencia
                    </th>
                    {syncedItems.map((product) => {
                      const meta = SUPERMARKET_META[product.supermarket];
                      const updatedIso =
                        product.priceUpdatedAt ?? product.lastSeenAt;
                      return (
                        <td
                          key={product.id}
                          className="border-l border-line-hairline px-3 py-3 align-top sm:px-4 sm:py-3.5"
                        >
                          <div className="space-y-1.5">
                            {updatedIso && (
                              <p className="text-[11px] tabular-nums text-ink-muted">
                                Act. {formatShortDateTime(updatedIso)}
                              </p>
                            )}
                            {product.productUrl && (
                              <a
                                href={product.productUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-accent-deep transition hover:text-accent-deep-hover"
                              >
                                <span>Ver en {meta.label}</span>
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3 w-3"
                                >
                                  <path d="M5 11L11 5M6.5 5H11v4.5" />
                                </svg>
                                <span className="sr-only">
                                  {" "}
                                  (abre en una nueva pestaña)
                                </span>
                              </a>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {lightboxProduct && lightboxProduct.imageUrl && (
        <ProductImageLightbox
          imageUrl={lightboxProduct.imageUrl}
          name={lightboxProduct.name}
          supermarket={lightboxProduct.supermarket}
          packagingText={lightboxProduct.packagingText}
          effectivePrice={lightboxProduct.effectivePrice}
          regularPrice={lightboxProduct.regularPrice}
          isPromo={lightboxProduct.isPromo}
          unitLabel={formatUnitPrice(
            lightboxProduct.unitPrice,
            lightboxProduct.unitType,
          )}
          productUrl={lightboxProduct.productUrl}
          onClose={() => setLightboxProduct(null)}
        />
      )}
    </div>,
    document.body,
  );
}
