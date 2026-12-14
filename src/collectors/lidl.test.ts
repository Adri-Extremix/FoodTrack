import { afterEach, describe, expect, it, vi } from "vitest";
import { LidlCollector, parseLidlSearchItems } from "./lidl";

describe("parseLidlSearchItems", () => {
  it("skips non-food items and Lidl-Plus-only products without general price.price", () => {
    const items = [
      {
        productId: 1001,
        fullTitle: "Naranja nacional malla 3 kg",
        category: "F+V",
        price: { currencyCode: "EUR" },
        lidlPlus: [{ price: { price: 0.95 }, lidlPlusText: "Con Lidl Plus" }],
      },
      {
        productId: 1002,
        fullTitle: "ESMARA Pantalón térmico",
        category: "Categorías/Moda/Moda femenina",
        keyfacts: {
          wonCategoryPrimary: "Mundos de necesidad/Moda y accesorios",
        },
        price: { price: 9.99 },
      },
      {
        productId: 1003,
        fullTitle: "Flor de Pascua",
        category: "P+F",
        keyfacts: {
          wonCategoryPrimary:
            "Mundos de necesidad/Comida y cerca de la comida/Flores y plantas/Flores y plantas",
        },
        price: { price: 3.49 },
      },
      {
        productId: 1004,
        fullTitle: "Sartén antiadherente",
        category: "NonFood",
        price: { price: 14.99 },
      },
    ];

    expect(parseLidlSearchItems(items)).toEqual([]);
  });

  it("extracts discounted food offer with oldPrice and validity dates", () => {
    const discounted = {
      productId: 11029692,
      fullTitle: "Tomate pera granel",
      category: "F+V",
      image: "https://www.lidl.es/assets/tomate.png",
      canonicalPath: "/p/tomate-pera-granel/p11029692",
      keyfacts: {
        wonCategoryPrimary:
          "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
      },
      price: {
        price: 1.39,
        oldPrice: 1.99,
        packaging: { text: "1 kg" },
      },
      storeStartDate: 1796598000,
      storeEndDate: 1797202799,
    };

    const products = parseLidlSearchItems([discounted]);

    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      supermarket: "lidl",
      externalId: "11029692",
      name: "Tomate pera granel",
      productUrl: "https://www.lidl.es/p/tomate-pera-granel/p11029692",
      packagingText: "1 kg",
      unitQuantity: 1,
      unitType: "kg",
      canonicalCategorySlug: "verdura",
      providerCategoryHint:
        "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
      regularPrice: 1.99,
      promoPrice: 1.39,
      promoValidFrom: new Date(1796598000 * 1000),
      promoValidUntil: new Date(1797202799 * 1000),
    });
  });

  it("extracts single-price food product as regularPrice without promoPrice", () => {
    const singlePrice = {
      productId: 11150946,
      fullTitle: "Arándanos bandeja 250 g",
      category: "Food",
      price: {
        price: 3.59,
        packaging: { text: "250 g" },
      },
      storeStartDate: null,
      storeEndDate: null,
    };

    const products = parseLidlSearchItems([singlePrice]);

    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      externalId: "11150946",
      regularPrice: 3.59,
      promoPrice: null,
      unitQuantity: 0.25,
      unitType: "kg",
    });
  });
});

describe("LidlCollector", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("paginates through store search results, filters food items, and deduplicates", async () => {
    const baseUrl =
      "https://www.lidl.es/q/api/search?assortment=ES&locale=es_ES&version=v2.0.0&store=1";

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            numFound: 3,
            items: [
              {
                gridbox: {
                  data: {
                    productId: 100,
                    fullTitle: "ESMARA Jersey",
                    category: "Categorías/Moda",
                    price: { price: 12.99 },
                  },
                },
              },
              {
                gridbox: {
                  data: {
                    productId: 201,
                    fullTitle: "Tomate pera granel",
                    category: "F+V",
                    price: { price: 1.39, packaging: { text: "1 kg" } },
                  },
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            numFound: 3,
            items: [
              {
                gridbox: {
                  data: {
                    productId: 202,
                    fullTitle: "Leche entera 1 L",
                    category: "Food",
                    price: { price: 0.95, packaging: { text: "1 L" } },
                  },
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    const collector = new LidlCollector(baseUrl, 2, 0, 1);
    const result = await collector.collect();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain("fetchsize=2");
    expect(fetchMock.mock.calls[0][0]).toContain("offset=0");
    expect(fetchMock.mock.calls[1][0]).toContain("offset=2");

    expect(result.products).toHaveLength(2);
    expect(result.products.map((p) => p.externalId)).toEqual(["201", "202"]);
  });

  it("retries transient 401/429 responses before succeeding", async () => {
    const baseUrl =
      "https://www.lidl.es/q/api/search?assortment=ES&locale=es_ES&version=v2.0.0&store=1";

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            numFound: 1,
            items: [
              {
                gridbox: {
                  data: {
                    productId: 201,
                    fullTitle: "Arándanos bandeja 250 g",
                    category: "Food",
                    price: { price: 3.59, packaging: { text: "250 g" } },
                  },
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    const collector = new LidlCollector(baseUrl, 60, 0, 2);
    const result = await collector.collect();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.products).toHaveLength(1);
  });

  it("throws when the search API yields 0 food products", async () => {
    const baseUrl =
      "https://www.lidl.es/q/api/search?assortment=ES&locale=es_ES&version=v2.0.0&store=1";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            numFound: 1,
            items: [
              {
                gridbox: {
                  data: {
                    productId: 100,
                    fullTitle: "ESMARA Jersey",
                    category: "Categorías/Moda",
                    price: { price: 12.99 },
                  },
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const collector = new LidlCollector(baseUrl, 60, 0, 1);
    await expect(collector.collect()).rejects.toThrow(
      `Lidl search API returned 0 food products (endpoint or response structure may have changed): ${baseUrl}`,
    );
  });
});
