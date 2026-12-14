import type { CanonicalCategorySlug } from "@/domain/taxonomy";
import type { Supermarket, UnitType } from "@/domain/types";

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
  canonicalCategorySlug?: CanonicalCategorySlug | null;
  providerCategoryHint?: string | null;
  regularPrice: number | null;
  promoPrice: number | null;
  promoValidFrom: Date | null;
  promoValidUntil: Date | null;
  isAvailable?: boolean;
}

export interface SupermarketCollector {
  readonly supermarket: Supermarket;
  collect(): Promise<{
    products: CollectedProduct[];
  }>;
}
