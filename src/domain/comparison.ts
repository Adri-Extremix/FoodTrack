import type { UnitType } from "./types";

export const MIN_COMPARE_PRODUCTS = 2;
export const MAX_COMPARE_PRODUCTS = 4;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PriceHistoryEntry {
  regularPrice: number | null;
  promoPrice: number | null;
  recordedAt: Date | string;
}

export interface PriceHistorySummary {
  entryCount: number;
  minPrice: number | null;
  maxPrice: number | null;
  previousPrice: number | null;
  deltaAmount: number | null;
  deltaPercent: number | null;
  lastChangedAt: string | null;
}

export interface ComparableProductInput {
  id: string;
  effectivePrice: number | null;
  regularPrice: number | null;
  isPromo: boolean;
  unitPrice: number | null;
  unitType: UnitType | null;
}

export interface ComparisonMetric {
  isBestUnitPrice: boolean;
  isBestTotalPrice: boolean;
  unitPriceDeltaAmount: number | null;
  unitPriceDeltaPercent: number | null;
  totalPriceDeltaAmount: number | null;
  totalPriceDeltaPercent: number | null;
  promoDiscountPercent: number | null;
}

export type UnitComparisonStatus =
  | "comparable"
  | "mixed_units"
  | "missing_units"
  | "insufficient";

export interface ComparisonAnalysis {
  unitComparisonStatus: UnitComparisonStatus;
  comparableUnitType: UnitType | null;
  distinctUnitTypes: UnitType[];
  bestUnitPrice: number | null;
  bestTotalPrice: number | null;
  maxUnitSavingsPercent: number | null;
  byId: Record<string, ComparisonMetric>;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function parseCompareIdsParam(raw: string | null): {
  ids: string[];
  error: string | null;
} {
  if (!raw || raw.trim().length === 0) {
    return {
      ids: [],
      error: "Debes indicar al menos un producto para comparar.",
    };
  }

  const tokens = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return {
      ids: [],
      error: "Debes indicar al menos un producto para comparar.",
    };
  }

  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const token of tokens) {
    if (!UUID_REGEX.test(token)) {
      return {
        ids: [],
        error: "Identificador de producto no válido.",
      };
    }
    const normalized = token.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      deduped.push(normalized);
    }
  }

  if (deduped.length > MAX_COMPARE_PRODUCTS) {
    return {
      ids: [],
      error: `Solo puedes comparar hasta ${MAX_COMPARE_PRODUCTS} productos a la vez.`,
    };
  }

  return { ids: deduped, error: null };
}

function getEntryObservedPrice(entry: PriceHistoryEntry): number | null {
  if (entry.promoPrice !== null && Number.isFinite(entry.promoPrice)) {
    return entry.promoPrice;
  }
  if (entry.regularPrice !== null && Number.isFinite(entry.regularPrice)) {
    return entry.regularPrice;
  }
  return null;
}

function toTimestamp(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  return date.getTime();
}

export function summarizePriceHistory(
  entries: PriceHistoryEntry[],
  currentEffectivePrice: number | null,
): PriceHistorySummary {
  const sorted = [...entries]
    .map((entry) => ({
      price: getEntryObservedPrice(entry),
      timestamp: toTimestamp(entry.recordedAt),
      iso:
        entry.recordedAt instanceof Date
          ? entry.recordedAt.toISOString()
          : new Date(entry.recordedAt).toISOString(),
    }))
    .filter((entry) => entry.price !== null && Number.isFinite(entry.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);

  const boundsPool: number[] = sorted.map((entry) => entry.price as number);
  if (currentEffectivePrice !== null && Number.isFinite(currentEffectivePrice)) {
    boundsPool.push(currentEffectivePrice);
  }

  const minPrice =
    boundsPool.length > 0 ? roundTwo(Math.min(...boundsPool)) : null;
  const maxPrice =
    boundsPool.length > 0 ? roundTwo(Math.max(...boundsPool)) : null;

  const lastChangedAt = sorted.length > 0 ? sorted[sorted.length - 1].iso : null;

  let previousPrice: number | null = null;
  if (currentEffectivePrice !== null && Number.isFinite(currentEffectivePrice)) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      const price = sorted[i].price as number;
      if (roundTwo(price) !== roundTwo(currentEffectivePrice)) {
        previousPrice = roundTwo(price);
        break;
      }
    }
  } else if (sorted.length >= 2) {
    const latest = sorted[sorted.length - 1].price as number;
    for (let i = sorted.length - 2; i >= 0; i--) {
      const price = sorted[i].price as number;
      if (roundTwo(price) !== roundTwo(latest)) {
        previousPrice = roundTwo(price);
        break;
      }
    }
  }

  let deltaAmount: number | null = null;
  let deltaPercent: number | null = null;
  if (
    currentEffectivePrice !== null &&
    Number.isFinite(currentEffectivePrice) &&
    previousPrice !== null &&
    previousPrice > 0
  ) {
    deltaAmount = roundTwo(currentEffectivePrice - previousPrice);
    deltaPercent = roundOne(
      ((currentEffectivePrice - previousPrice) / previousPrice) * 100,
    );
  }

  return {
    entryCount: sorted.length,
    minPrice,
    maxPrice,
    previousPrice,
    deltaAmount,
    deltaPercent,
    lastChangedAt,
  };
}

function getPromoDiscountPercent(item: ComparableProductInput): number | null {
  if (
    !item.isPromo ||
    item.regularPrice === null ||
    item.effectivePrice === null ||
    item.regularPrice <= 0 ||
    item.effectivePrice >= item.regularPrice
  ) {
    return null;
  }
  return Math.round(
    ((item.regularPrice - item.effectivePrice) / item.regularPrice) * 100,
  );
}

export function analyzeComparison(
  items: ComparableProductInput[],
): ComparisonAnalysis {
  const byId: Record<string, ComparisonMetric> = {};

  for (const item of items) {
    byId[item.id] = {
      isBestUnitPrice: false,
      isBestTotalPrice: false,
      unitPriceDeltaAmount: null,
      unitPriceDeltaPercent: null,
      totalPriceDeltaAmount: null,
      totalPriceDeltaPercent: null,
      promoDiscountPercent: getPromoDiscountPercent(item),
    };
  }

  if (items.length < MIN_COMPARE_PRODUCTS) {
    return {
      unitComparisonStatus: "insufficient",
      comparableUnitType: null,
      distinctUnitTypes: [],
      bestUnitPrice: null,
      bestTotalPrice: null,
      maxUnitSavingsPercent: null,
      byId,
    };
  }

  const totalPriced = items.filter(
    (item) => item.effectivePrice !== null && item.effectivePrice > 0,
  );
  const bestTotalPrice =
    totalPriced.length >= 2
      ? roundTwo(
          Math.min(...totalPriced.map((item) => item.effectivePrice as number)),
        )
      : null;

  if (bestTotalPrice !== null) {
    for (const item of totalPriced) {
      const price = item.effectivePrice as number;
      const metric = byId[item.id];
      const delta = roundTwo(price - bestTotalPrice);
      metric.isBestTotalPrice = delta === 0;
      metric.totalPriceDeltaAmount = delta;
      metric.totalPriceDeltaPercent =
        delta === 0
          ? 0
          : roundOne(((price - bestTotalPrice) / bestTotalPrice) * 100);
    }
  }

  const unitPriced = items.filter(
    (item) =>
      item.unitPrice !== null && item.unitPrice > 0 && item.unitType !== null,
  );

  const distinctUnitTypes: UnitType[] = [];
  for (const item of unitPriced) {
    const unitType = item.unitType as UnitType;
    if (!distinctUnitTypes.includes(unitType)) {
      distinctUnitTypes.push(unitType);
    }
  }

  if (distinctUnitTypes.length > 1) {
    return {
      unitComparisonStatus: "mixed_units",
      comparableUnitType: null,
      distinctUnitTypes,
      bestUnitPrice: null,
      bestTotalPrice,
      maxUnitSavingsPercent: null,
      byId,
    };
  }

  if (distinctUnitTypes.length === 0 || unitPriced.length < 2) {
    return {
      unitComparisonStatus: "missing_units",
      comparableUnitType: null,
      distinctUnitTypes,
      bestUnitPrice: null,
      bestTotalPrice,
      maxUnitSavingsPercent: null,
      byId,
    };
  }

  const unitPrices = unitPriced.map((item) => item.unitPrice as number);
  const bestUnitPrice = roundTwo(Math.min(...unitPrices));
  const worstUnitPrice = roundTwo(Math.max(...unitPrices));
  const maxUnitSavingsPercent =
    worstUnitPrice > bestUnitPrice && worstUnitPrice > 0
      ? Math.round(((worstUnitPrice - bestUnitPrice) / worstUnitPrice) * 100)
      : 0;

  for (const item of unitPriced) {
    const unitPrice = item.unitPrice as number;
    const metric = byId[item.id];
    const delta = roundTwo(unitPrice - bestUnitPrice);
    metric.isBestUnitPrice = delta === 0;
    metric.unitPriceDeltaAmount = delta;
    metric.unitPriceDeltaPercent =
      delta === 0
        ? 0
        : roundOne(((unitPrice - bestUnitPrice) / bestUnitPrice) * 100);
  }

  return {
    unitComparisonStatus: "comparable",
    comparableUnitType: distinctUnitTypes[0],
    distinctUnitTypes,
    bestUnitPrice,
    bestTotalPrice,
    maxUnitSavingsPercent,
    byId,
  };
}
