import type { Supermarket, UnitType } from "@/domain/types";

export const SUPERMARKET_META: Record<
  Supermarket,
  { label: string; badgeClass: string }
> = {
  mercadona: {
    label: "Mercadona",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  lidl: {
    label: "Lidl",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
  },
  dia: {
    label: "Dia",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  ahorramas: {
    label: "Ahorramás",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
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

export interface CategoryOption {
  id: number;
  slug: string;
  name: string;
  parentId: number | null;
  productCount: number;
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
  effectivePrice: number | null;
  isPromo: boolean;
  isEstimated: boolean;
  unitPrice: number | null;
  inShoppingList: boolean;
  shoppingListItemId: string | null;
}
