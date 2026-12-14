import { describe, expect, it } from "vitest";
import {
  analyzeComparison,
  MAX_COMPARE_PRODUCTS,
  parseCompareIdsParam,
  summarizePriceHistory,
  type ComparableProductInput,
  type PriceHistoryEntry,
} from "./comparison";

describe("parseCompareIdsParam", () => {
  const idA = "11111111-1111-4111-8111-111111111111";
  const idB = "22222222-2222-4222-8222-222222222222";
  const idC = "33333333-3333-4333-8333-333333333333";
  const idD = "44444444-4444-4444-8444-444444444444";
  const idE = "55555555-5555-4555-8555-555555555555";

  it("parses deduplicated UUIDs preserving request order", () => {
    const result = parseCompareIdsParam(` ${idB}, ${idA} , ${idB} `);
    expect(result).toEqual({ ids: [idB, idA], error: null });
  });

  it("rejects empty or missing ids", () => {
    expect(parseCompareIdsParam(null).error).not.toBeNull();
    expect(parseCompareIdsParam("   ").error).not.toBeNull();
  });

  it("rejects non-UUID tokens", () => {
    const result = parseCompareIdsParam(`${idA},not-a-uuid`);
    expect(result.ids).toEqual([]);
    expect(result.error).not.toBeNull();
  });

  it("rejects more than MAX_COMPARE_PRODUCTS unique ids", () => {
    expect(MAX_COMPARE_PRODUCTS).toBe(4);
    const result = parseCompareIdsParam([idA, idB, idC, idD, idE].join(","));
    expect(result.ids).toEqual([]);
    expect(result.error).not.toBeNull();
  });
});

describe("summarizePriceHistory", () => {
  it("computes min, max, and delta against the most recent differing price", () => {
    const entries: PriceHistoryEntry[] = [
      {
        regularPrice: 2.5,
        promoPrice: null,
        recordedAt: new Date("2026-11-01T10:00:00Z"),
      },
      {
        regularPrice: 2.5,
        promoPrice: 1.99,
        recordedAt: new Date("2026-11-15T10:00:00Z"),
      },
      {
        regularPrice: 2.29,
        promoPrice: null,
        recordedAt: new Date("2026-12-01T10:00:00Z"),
      },
    ];

    const summary = summarizePriceHistory(entries, 2.29);

    expect(summary).toEqual({
      entryCount: 3,
      minPrice: 1.99,
      maxPrice: 2.5,
      previousPrice: 1.99,
      deltaAmount: 0.3,
      deltaPercent: 15.1,
      lastChangedAt: "2026-12-01T10:00:00.000Z",
    });
  });

  it("returns null previousPrice and delta when price has never changed", () => {
    const entries: PriceHistoryEntry[] = [
      {
        regularPrice: 1.85,
        promoPrice: null,
        recordedAt: new Date("2026-12-01T10:00:00Z"),
      },
    ];

    const summary = summarizePriceHistory(entries, 1.85);

    expect(summary).toEqual({
      entryCount: 1,
      minPrice: 1.85,
      maxPrice: 1.85,
      previousPrice: null,
      deltaAmount: null,
      deltaPercent: null,
      lastChangedAt: "2026-12-01T10:00:00.000Z",
    });
  });

  it("handles empty history while still reflecting currentEffectivePrice as bounds", () => {
    const summary = summarizePriceHistory([], 3.1);

    expect(summary).toEqual({
      entryCount: 0,
      minPrice: 3.1,
      maxPrice: 3.1,
      previousPrice: null,
      deltaAmount: null,
      deltaPercent: null,
      lastChangedAt: null,
    });
  });
});

describe("analyzeComparison", () => {
  it("identifies the best unit price, savings percentages, and promo discounts for matching units", () => {
    const items: ComparableProductInput[] = [
      {
        id: "a",
        effectivePrice: 2.4,
        regularPrice: 3.0,
        isPromo: true,
        unitPrice: 4.8,
        unitType: "kg",
      },
      {
        id: "b",
        effectivePrice: 3.0,
        regularPrice: 3.0,
        isPromo: false,
        unitPrice: 6.0,
        unitType: "kg",
      },
    ];

    const analysis = analyzeComparison(items);

    expect(analysis.unitComparisonStatus).toBe("comparable");
    expect(analysis.comparableUnitType).toBe("kg");
    expect(analysis.bestUnitPrice).toBe(4.8);
    expect(analysis.bestTotalPrice).toBe(2.4);
    expect(analysis.maxUnitSavingsPercent).toBe(20);

    expect(analysis.byId.a).toEqual({
      isBestUnitPrice: true,
      isBestTotalPrice: true,
      unitPriceDeltaAmount: 0,
      unitPriceDeltaPercent: 0,
      totalPriceDeltaAmount: 0,
      totalPriceDeltaPercent: 0,
      promoDiscountPercent: 20,
    });

    expect(analysis.byId.b).toEqual({
      isBestUnitPrice: false,
      isBestTotalPrice: false,
      unitPriceDeltaAmount: 1.2,
      unitPriceDeltaPercent: 25,
      totalPriceDeltaAmount: 0.6,
      totalPriceDeltaPercent: 25,
      promoDiscountPercent: null,
    });
  });

  it("marks ties as winners when two items share the lowest unit price", () => {
    const items: ComparableProductInput[] = [
      {
        id: "a",
        effectivePrice: 1.5,
        regularPrice: 1.5,
        isPromo: false,
        unitPrice: 3.0,
        unitType: "l",
      },
      {
        id: "b",
        effectivePrice: 3.0,
        regularPrice: 3.0,
        isPromo: false,
        unitPrice: 3.0,
        unitType: "l",
      },
    ];

    const analysis = analyzeComparison(items);

    expect(analysis.unitComparisonStatus).toBe("comparable");
    expect(analysis.byId.a.isBestUnitPrice).toBe(true);
    expect(analysis.byId.b.isBestUnitPrice).toBe(true);
    expect(analysis.byId.a.isBestTotalPrice).toBe(true);
    expect(analysis.byId.b.isBestTotalPrice).toBe(false);
    expect(analysis.maxUnitSavingsPercent).toBe(0);
  });

  it("flags mixed_units and avoids declaring a unit-price winner across incompatible unit types", () => {
    const items: ComparableProductInput[] = [
      {
        id: "a",
        effectivePrice: 2.0,
        regularPrice: 2.0,
        isPromo: false,
        unitPrice: 4.0,
        unitType: "kg",
      },
      {
        id: "b",
        effectivePrice: 1.8,
        regularPrice: 1.8,
        isPromo: false,
        unitPrice: 0.3,
        unitType: "unit",
      },
    ];

    const analysis = analyzeComparison(items);

    expect(analysis.unitComparisonStatus).toBe("mixed_units");
    expect(analysis.comparableUnitType).toBeNull();
    expect(analysis.distinctUnitTypes).toEqual(["kg", "unit"]);
    expect(analysis.bestUnitPrice).toBeNull();
    expect(analysis.byId.a.isBestUnitPrice).toBe(false);
    expect(analysis.byId.b.isBestUnitPrice).toBe(false);
    expect(analysis.byId.a.unitPriceDeltaAmount).toBeNull();
    expect(analysis.byId.b.isBestTotalPrice).toBe(true);
    expect(analysis.byId.a.totalPriceDeltaAmount).toBe(0.2);
  });

  it("flags missing_units when fewer than two items have unit prices", () => {
    const items: ComparableProductInput[] = [
      {
        id: "a",
        effectivePrice: 2.0,
        regularPrice: 2.0,
        isPromo: false,
        unitPrice: 4.0,
        unitType: "kg",
      },
      {
        id: "b",
        effectivePrice: 2.5,
        regularPrice: 2.5,
        isPromo: false,
        unitPrice: null,
        unitType: null,
      },
    ];

    const analysis = analyzeComparison(items);

    expect(analysis.unitComparisonStatus).toBe("missing_units");
    expect(analysis.bestUnitPrice).toBeNull();
    expect(analysis.byId.a.isBestUnitPrice).toBe(false);
    expect(analysis.byId.a.isBestTotalPrice).toBe(true);
  });

  it("flags insufficient when fewer than two products are passed", () => {
    const analysis = analyzeComparison([
      {
        id: "a",
        effectivePrice: 2.0,
        regularPrice: 2.5,
        isPromo: true,
        unitPrice: 4.0,
        unitType: "kg",
      },
    ]);

    expect(analysis.unitComparisonStatus).toBe("insufficient");
    expect(analysis.byId.a.isBestUnitPrice).toBe(false);
    expect(analysis.byId.a.isBestTotalPrice).toBe(false);
    expect(analysis.byId.a.promoDiscountPercent).toBe(20);
  });
});
