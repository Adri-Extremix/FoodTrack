import { describe, expect, it } from "vitest";
import { getEffectivePrice, getUnitPrice } from "./pricing";
import type { PriceSnapshot } from "./types";

describe("getEffectivePrice", () => {
  it("returns promoPrice when the promo window is active", () => {
    const snapshot: PriceSnapshot = {
      regularPrice: 1.99,
      promoPrice: 1.39,
      promoValidFrom: new Date("2026-12-07T00:00:00Z"),
      promoValidUntil: new Date("2026-12-13T23:59:59Z"),
      isEstimated: false,
    };

    const result = getEffectivePrice(snapshot, new Date("2026-12-10T12:00:00Z"));

    expect(result).toEqual({
      price: 1.39,
      isPromo: true,
      isEstimated: false,
    });
  });

  it("falls back to regularPrice marked as estimated once the promo expires", () => {
    const snapshot: PriceSnapshot = {
      regularPrice: 1.99,
      promoPrice: 1.39,
      promoValidFrom: new Date("2026-12-07T00:00:00Z"),
      promoValidUntil: new Date("2026-12-13T23:59:59Z"),
      isEstimated: false,
    };

    const result = getEffectivePrice(snapshot, new Date("2026-12-15T10:00:00Z"));

    expect(result).toEqual({
      price: 1.99,
      isPromo: false,
      isEstimated: true,
    });
  });

  it("uses regularPrice with original isEstimated flag when there is no promo", () => {
    const snapshot: PriceSnapshot = {
      regularPrice: 3.59,
      promoPrice: null,
      promoValidFrom: null,
      promoValidUntil: null,
      isEstimated: false,
    };

    const result = getEffectivePrice(snapshot, new Date("2026-12-10T12:00:00Z"));

    expect(result).toEqual({
      price: 3.59,
      isPromo: false,
      isEstimated: false,
    });
  });

  it("falls back to regularPrice as estimated when snapshot is already marked estimated even if promo has no end date", () => {
    const snapshot: PriceSnapshot = {
      regularPrice: 1.99,
      promoPrice: 1.39,
      promoValidFrom: null,
      promoValidUntil: null,
      isEstimated: true,
    };

    const result = getEffectivePrice(snapshot, new Date("2026-12-15T10:00:00Z"));

    expect(result).toEqual({
      price: 1.99,
      isPromo: false,
      isEstimated: true,
    });
  });

  it("returns null when a single-price promo expires without a fallback regularPrice", () => {
    const snapshot: PriceSnapshot = {
      regularPrice: null,
      promoPrice: 3.49,
      promoValidFrom: new Date("2026-12-07T00:00:00Z"),
      promoValidUntil: new Date("2026-12-13T23:59:59Z"),
      isEstimated: false,
    };

    const result = getEffectivePrice(snapshot, new Date("2026-12-15T10:00:00Z"));

    expect(result).toBeNull();
  });
});

describe("getUnitPrice", () => {
  it("normalizes price per unit rounded to 2 decimal places", () => {
    expect(getUnitPrice(3.49, 0.7)).toBe(4.99);
    expect(getUnitPrice(3.59, 0.25)).toBe(14.36);
  });

  it("returns null when unitQuantity is missing or non-positive", () => {
    expect(getUnitPrice(2.5, null)).toBeNull();
    expect(getUnitPrice(2.5, 0)).toBeNull();
    expect(getUnitPrice(2.5, -1)).toBeNull();
  });
});
