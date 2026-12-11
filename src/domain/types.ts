export type Supermarket = "mercadona" | "lidl" | "dia" | "ahorramas";

export type UnitType = "kg" | "l" | "unit";

export type CategorySource = "provider" | "rules" | "manual";

export type SyncStatus = "running" | "success" | "failed";

export interface PriceSnapshot {
  regularPrice: number | null;
  promoPrice: number | null;
  promoValidFrom: Date | null;
  promoValidUntil: Date | null;
  isEstimated: boolean;
}

export interface EffectivePrice {
  price: number;
  isPromo: boolean;
  isEstimated: boolean;
}
