import type { Supermarket, UnitType } from "@/domain/types";

export interface CollectedCategory {
  externalId: number;
  name: string;
  slug: string;
  parentExternalId: number | null;
}

export interface CollectedProduct {
  supermarket: Supermarket;
  externalId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  packagingText: string | null;
  unitQuantity: number | null;
  unitType: UnitType | null;
  providerCategoryExternalId: number | null;
  providerCategoryHint?: string | null;
  regularPrice: number | null;
  promoPrice: number | null;
  promoValidFrom: Date | null;
  promoValidUntil: Date | null;
  isAvailable?: boolean;
}

export interface SupermarketCollector {
  readonly supermarket: Supermarket;
  readonly providesCanonicalCategories?: boolean;
  collect(): Promise<{
    categories?: CollectedCategory[];
    products: CollectedProduct[];
  }>;
}
