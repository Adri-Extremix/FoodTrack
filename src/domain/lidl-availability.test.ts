import { describe, expect, it } from "vitest";
import {
  computeNextLidlTtlOnSeen,
  LIDL_INITIAL_TTL_DAYS,
  LIDL_MAX_TTL_DAYS,
  LIDL_MIN_TTL_DAYS,
  LIDL_PURCHASED_MIN_TTL_DAYS,
  LIDL_REAPPEARANCE_STEP_DAYS,
  resolveUnseenLidlProduct,
} from "./lidl-availability";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("computeNextLidlTtlOnSeen", () => {
  const now = new Date("2026-12-14T10:00:00Z");

  it("starts new products at the initial conservative TTL", () => {
    expect(computeNextLidlTtlOnSeen(undefined, now)).toBe(LIDL_INITIAL_TTL_DAYS);
  });

  it("keeps TTL unchanged when seen again within the same campaign (< 14 days)", () => {
    const existing = {
      lastSeenAt: new Date(now.getTime() - 13 * DAY_MS),
      ttlDays: 30,
    };

    expect(computeNextLidlTtlOnSeen(existing, now)).toBe(30);
  });

  it("increases TTL additively when reappearing after >= 14 days", () => {
    const existing = {
      lastSeenAt: new Date(now.getTime() - 14 * DAY_MS),
      ttlDays: 30,
    };

    expect(computeNextLidlTtlOnSeen(existing, now)).toBe(
      30 + LIDL_REAPPEARANCE_STEP_DAYS,
    );
  });

  it("caps TTL at LIDL_MAX_TTL_DAYS", () => {
    const existing = {
      lastSeenAt: new Date(now.getTime() - 30 * DAY_MS),
      ttlDays: 170,
    };

    expect(computeNextLidlTtlOnSeen(existing, now)).toBe(LIDL_MAX_TTL_DAYS);
  });
});

describe("resolveUnseenLidlProduct", () => {
  const now = new Date("2026-12-14T10:00:00Z");

  it("keeps an unseen product available while within its TTL", () => {
    const result = resolveUnseenLidlProduct(
      {
        lastSeenAt: new Date(now.getTime() - 30 * DAY_MS),
        ttlDays: 30,
        purchaseCount: 0,
      },
      now,
    );

    expect(result).toEqual({ keepAvailable: true, nextTtlDays: 30 });
  });

  it("expires an unseen product past its TTL and halves ttlDays (multiplicative decrease)", () => {
    const result = resolveUnseenLidlProduct(
      {
        lastSeenAt: new Date(now.getTime() - 121 * DAY_MS),
        ttlDays: 120,
        purchaseCount: 0,
      },
      now,
    );

    expect(result).toEqual({ keepAvailable: false, nextTtlDays: 60 });
  });

  it("never drops ttlDays below LIDL_MIN_TTL_DAYS on expiration", () => {
    const result = resolveUnseenLidlProduct(
      {
        lastSeenAt: new Date(now.getTime() - 31 * DAY_MS),
        ttlDays: 30,
        purchaseCount: 0,
      },
      now,
    );

    expect(result).toEqual({
      keepAvailable: false,
      nextTtlDays: LIDL_MIN_TTL_DAYS,
    });
  });

  it("applies the purchased TTL floor for items with purchaseCount > 0", () => {
    const withinFloor = resolveUnseenLidlProduct(
      {
        lastSeenAt: new Date(now.getTime() - 60 * DAY_MS),
        ttlDays: 30,
        purchaseCount: 2,
      },
      now,
    );
    expect(withinFloor).toEqual({ keepAvailable: true, nextTtlDays: 30 });

    const pastFloor = resolveUnseenLidlProduct(
      {
        lastSeenAt: new Date(
          now.getTime() - (LIDL_PURCHASED_MIN_TTL_DAYS + 1) * DAY_MS,
        ),
        ttlDays: 30,
        purchaseCount: 2,
      },
      now,
    );
    expect(pastFloor).toEqual({
      keepAvailable: false,
      nextTtlDays: LIDL_MIN_TTL_DAYS,
    });
  });
});
