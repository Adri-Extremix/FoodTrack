import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const { requireApiAuthMock, getDbMock } = vi.hoisted(() => ({
  requireApiAuthMock: vi.fn(),
  getDbMock: vi.fn(),
}));

vi.mock("@/lib/api-auth", () => ({
  requireApiAuth: requireApiAuthMock,
}));

vi.mock("@/db", () => ({
  getDb: getDbMock,
}));

import { GET } from "./route";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const ID_MISSING = "33333333-3333-4333-8333-333333333333";

function createFakeDb(
  productRows: unknown[],
  historyRows: unknown[],
) {
  let callIndex = 0;
  return {
    select: vi.fn(() => {
      const idx = callIndex++;
      if (idx === 0) {
        return {
          from: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              leftJoin: vi.fn().mockReturnValue({
                leftJoin: vi.fn().mockReturnValue({
                  leftJoin: vi.fn().mockReturnValue({
                    where: vi.fn().mockResolvedValue(productRows),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(historyRows),
          }),
        }),
      };
    }),
  };
}

describe("GET /api/products/compare", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
    requireApiAuthMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns auth error when unauthenticated", async () => {
    requireApiAuthMock.mockResolvedValue(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    );

    const res = await GET(
      new Request(`http://localhost/api/products/compare?ids=${ID_A},${ID_B}`),
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 when ids query param is missing or invalid", async () => {
    const missing = await GET(
      new Request("http://localhost/api/products/compare"),
    );
    expect(missing.status).toBe(400);

    const malformed = await GET(
      new Request("http://localhost/api/products/compare?ids=bad-id"),
    );
    expect(malformed.status).toBe(400);
  });

  it("returns compared items in requested order with price history summaries and missingIds", async () => {
    const productRows = [
      {
        id: ID_A,
        supermarket: "mercadona",
        externalId: "m-1",
        name: "Aceite de oliva virgen extra",
        brand: "Hacendado",
        imageUrl: "https://example.com/a.jpg",
        productUrl: "https://tienda.mercadona.es/product/m-1",
        packagingText: "Botella 1 L",
        unitQuantity: "1.0000",
        unitType: "l",
        categoryId: 10,
        categoryName: "Aceite",
        categorySlug: "aceite",
        parentCategoryId: 1,
        parentCategoryName: "Despensa",
        categorySource: "provider",
        purchaseCount: 4,
        lastPurchasedAt: new Date("2026-12-01T10:00:00Z"),
        isAvailable: true,
        lastSeenAt: new Date("2026-12-14T08:00:00Z"),
        regularPrice: "7.20",
        promoPrice: null,
        promoValidFrom: null,
        promoValidUntil: null,
        isEstimated: false,
        priceUpdatedAt: new Date("2026-12-14T08:00:00Z"),
        shoppingListItemId: "list-1",
      },
      {
        id: ID_B,
        supermarket: "lidl",
        externalId: "l-2",
        name: "Aceite de oliva virgen extra Olisone",
        brand: "Olisone",
        imageUrl: "https://example.com/b.jpg",
        productUrl: "https://www.lidl.es/p/l-2",
        packagingText: "Botella 750 ml",
        unitQuantity: "0.7500",
        unitType: "l",
        categoryId: 10,
        categoryName: "Aceite",
        categorySlug: "aceite",
        parentCategoryId: 1,
        parentCategoryName: "Despensa",
        categorySource: "rules",
        purchaseCount: 0,
        lastPurchasedAt: null,
        isAvailable: true,
        lastSeenAt: new Date("2026-12-14T07:30:00Z"),
        regularPrice: "6.00",
        promoPrice: "4.80",
        promoValidFrom: new Date("2026-12-10T00:00:00Z"),
        promoValidUntil: new Date("2026-12-20T23:59:59Z"),
        isEstimated: false,
        priceUpdatedAt: new Date("2026-12-14T07:30:00Z"),
        shoppingListItemId: null,
      },
    ];

    const historyRows = [
      {
        productId: ID_A,
        regularPrice: "8.00",
        promoPrice: null,
        recordedAt: new Date("2026-11-10T10:00:00Z"),
      },
      {
        productId: ID_A,
        regularPrice: "7.20",
        promoPrice: null,
        recordedAt: new Date("2026-12-10T10:00:00Z"),
      },
    ];

    getDbMock.mockReturnValue(createFakeDb(productRows, historyRows));

    const res = await GET(
      new Request(
        `http://localhost/api/products/compare?ids=${ID_B},${ID_A},${ID_MISSING}`,
      ),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      items: Array<{
        id: string;
        effectivePrice: number | null;
        unitPrice: number | null;
        inShoppingList: boolean;
        priceHistory: {
          entryCount: number;
          minPrice: number | null;
          maxPrice: number | null;
          previousPrice: number | null;
          deltaAmount: number | null;
          deltaPercent: number | null;
        };
      }>;
      missingIds: string[];
    };

    expect(body.items.map((item) => item.id)).toEqual([ID_B, ID_A]);
    expect(body.missingIds).toEqual([ID_MISSING]);

    // First item (ID_B): promo active 4.80 / 0.75 L = 6.40 €/L
    expect(body.items[0].effectivePrice).toBe(4.8);
    expect(body.items[0].unitPrice).toBe(6.4);
    expect(body.items[0].inShoppingList).toBe(false);
    expect(body.items[0].priceHistory.entryCount).toBe(0);

    // Second item (ID_A): dropped from 8.00 to 7.20 (-10%)
    expect(body.items[1].effectivePrice).toBe(7.2);
    expect(body.items[1].unitPrice).toBe(7.2);
    expect(body.items[1].inShoppingList).toBe(true);
    expect(body.items[1].priceHistory).toMatchObject({
      entryCount: 2,
      minPrice: 7.2,
      maxPrice: 8,
      previousPrice: 8,
      deltaAmount: -0.8,
      deltaPercent: -10,
    });
  });
});
