"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Supermarket } from "@/domain/types";
import { getZoomImageUrl } from "@/lib/product-image";
import { formatEuro, SUPERMARKET_META } from "./formatters";
import { SupermarketMark } from "./supermarket-mark";

interface ProductImageLightboxProps {
  imageUrl: string;
  name: string;
  supermarket: Supermarket;
  packagingText?: string | null;
  effectivePrice?: number | null;
  regularPrice?: number | null;
  isPromo?: boolean;
  unitLabel?: string | null;
  productUrl?: string | null;
  onClose: () => void;
}

export function ProductImageLightbox({
  imageUrl,
  name,
  supermarket,
  packagingText = null,
  effectivePrice = null,
  regularPrice = null,
  isPromo = false,
  unitLabel = null,
  productUrl = null,
  onClose,
}: ProductImageLightboxProps) {
  const [loadedZoomUrl, setLoadedZoomUrl] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const zoomUrl = getZoomImageUrl(imageUrl, 800);
  const needsUpgrade = zoomUrl !== imageUrl;
  // Show the already-cached thumbnail immediately at 0ms, then swap once high-res is decoded
  const activeSrc =
    !needsUpgrade || loadedZoomUrl === zoomUrl ? zoomUrl : imageUrl;
  const meta = SUPERMARKET_META[supermarket];

  useEffect(() => {
    if (!needsUpgrade) return;
    let cancelled = false;

    const preload = new window.Image();
    preload.onload = () => {
      if (cancelled) return;
      if (typeof preload.decode === "function") {
        preload
          .decode()
          .catch(() => {})
          .finally(() => {
            if (!cancelled) setLoadedZoomUrl(zoomUrl);
          });
      } else {
        setLoadedZoomUrl(zoomUrl);
      }
    };
    preload.src = zoomUrl;

    return () => {
      cancelled = true;
    };
  }, [needsUpgrade, zoomUrl]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line-hairline px-4 py-2.5">
          <SupermarketMark supermarket={supermarket} />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar imagen ampliada"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-base font-semibold text-ink-muted transition hover:bg-surface-hover hover:text-ink sm:min-h-9 sm:min-w-9"
          >
            ×
          </button>
        </div>

        <div className="flex aspect-square max-h-[58dvh] w-full items-center justify-center bg-packshot-stage p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeSrc}
            alt={name}
            className="h-full w-full object-contain dark:mix-blend-multiply"
          />
        </div>

        <div className="space-y-2 border-t border-line-hairline px-4 py-3.5">
          <div>
            <h2
              id={titleId}
              className="text-sm font-semibold leading-snug text-ink"
            >
              {name}
            </h2>
            {packagingText && (
              <p className="mt-0.5 text-xs text-ink-muted">{packagingText}</p>
            )}
          </div>

          {(effectivePrice !== null || unitLabel || productUrl) && (
            <div className="flex flex-wrap items-end justify-between gap-2 pt-0.5">
              {(effectivePrice !== null || unitLabel) && (
                <div className="tabular-nums">
                  {effectivePrice !== null && (
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-bold text-ink">
                        {formatEuro(effectivePrice)}
                      </span>
                      {isPromo &&
                        regularPrice !== null &&
                        regularPrice !== effectivePrice && (
                          <span className="text-xs text-ink-muted line-through">
                            {formatEuro(regularPrice)}
                          </span>
                        )}
                    </div>
                  )}
                  {unitLabel && (
                    <p className="text-xs font-semibold text-accent-deep">
                      {unitLabel}
                    </p>
                  )}
                </div>
              )}

              {productUrl && (
                <a
                  href={productUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-surface-recessed px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink"
                >
                  <span>Ver en {meta.label}</span>
                  <span aria-hidden="true" className="text-ink-muted">
                    ↗
                  </span>
                  <span className="sr-only"> (abre en una nueva pestaña)</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
