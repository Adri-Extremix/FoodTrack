import type { PriceHistorySummary } from "@/domain/comparison";
import type { Supermarket, UnitType } from "@/domain/types";

export const SUPERMARKET_META: Record<
  Supermarket,
  { label: string; indicatorClass: string }
> = {
  mercadona: {
    label: "Mercadona",
    indicatorClass: "bg-emerald-600 dark:bg-emerald-400",
  },
  lidl: {
    label: "Lidl",
    indicatorClass: "bg-blue-700 dark:bg-blue-400",
  },
  dia: {
    label: "Dia",
    indicatorClass: "bg-rose-600 dark:bg-rose-400",
  },
  ahorramas: {
    label: "Ahorramás",
    indicatorClass: "bg-amber-700 dark:bg-amber-400",
  },
};

export function formatEuro(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export function formatUnitLabel(unitType: UnitType): string {
  return unitType === "kg" ? "kg" : unitType === "l" ? "L" : "ud";
}

export function formatUnitPrice(
  unitPrice: number | null,
  unitType: UnitType | null,
): string | null {
  if (unitPrice === null || !unitType) {
    return null;
  }
  return `${formatEuro(unitPrice)}/${formatUnitLabel(unitType)}`;
}

export function formatNormalizedQuantity(
  unitQuantity: number | null,
  unitType: UnitType | null,
): string | null {
  if (unitQuantity === null || !Number.isFinite(unitQuantity) || unitQuantity <= 0 || !unitType) {
    return null;
  }

  const fmt = (value: number, maxFractionDigits: number) =>
    new Intl.NumberFormat("es-ES", {
      maximumFractionDigits: maxFractionDigits,
    }).format(value);

  if (unitType === "kg") {
    if (unitQuantity < 1) {
      return `${fmt(Math.round(unitQuantity * 1000), 0)} g`;
    }
    return `${fmt(unitQuantity, 2)} kg`;
  }

  if (unitType === "l") {
    if (unitQuantity < 1) {
      return `${fmt(Math.round(unitQuantity * 1000), 0)} ml`;
    }
    return `${fmt(unitQuantity, 2)} L`;
  }

  const rounded = fmt(unitQuantity, 2);
  return unitQuantity === 1 ? `${rounded} ud` : `${rounded} uds`;
}

export function formatPercent(value: number): string {
  const formatted = new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(Math.abs(value));
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${formatted}%`;
}

export function formatShortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDuration(
  startedAt: string,
  finishedAt: string | null,
): string | null {
  if (!finishedAt) return null;
  const start = new Date(startedAt).getTime();
  const end = new Date(finishedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const seconds = Math.round((end - start) / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  return remSeconds > 0 ? `${minutes} m ${remSeconds} s` : `${minutes} m`;
}

export interface CategoryOption {
  id: number;
  slug: string;
  name: string;
  parentId: number | null;
  productCount: number;
  purchaseCount?: number;
}

export interface ProductListItem {
  id: string;
  supermarket: Supermarket;
  externalId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  packagingText: string | null;
  unitQuantity: number | null;
  unitType: UnitType | null;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  parentCategoryId: number | null;
  parentCategoryName: string | null;
  categorySource: "provider" | "rules" | "manual";
  purchaseCount: number;
  lastPurchasedAt: string | null;
  regularPrice: number | null;
  promoPrice: number | null;
  promoValidUntil?: string | null;
  effectivePrice: number | null;
  isPromo: boolean;
  isEstimated: boolean;
  unitPrice: number | null;
  inShoppingList: boolean;
  shoppingListItemId: string | null;
}

export interface ComparedProductItem extends ProductListItem {
  promoValidFrom: string | null;
  priceUpdatedAt: string | null;
  lastSeenAt: string | null;
  isAvailable: boolean;
  priceHistory: PriceHistorySummary;
}
