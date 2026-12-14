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

export function formatUnitPrice(
  unitPrice: number | null,
  unitType: UnitType | null,
): string | null {
  if (unitPrice === null || !unitType) {
    return null;
  }
  const unitLabel = unitType === "kg" ? "kg" : unitType === "l" ? "L" : "ud";
  return `${formatEuro(unitPrice)}/${unitLabel}`;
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
