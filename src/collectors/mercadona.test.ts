import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MercadonaCollector,
  parseMercadonaCategoriesResponse,
  parseMercadonaCategoryDetail,
} from "./mercadona";

describe("Mercadona parser", () => {
  it("extracts parent and child categories from the root response", () => {
    const categories = parseMercadonaCategoriesResponse({
      results: [
        {
          id: 12,
          name: "Aceite, especias y salsas",
          categories: [
            { id: 112, name: "Aceite, vinagre y sal" },
            { id: 115, name: "Especias" },
          ],
        },
      ],
    });

    expect(categories).toEqual([
      {
        externalId: 12,
        name: "Aceite, especias y salsas",
        slug: "aceite-especias-y-salsas",
        parentExternalId: null,
      },
      {
        externalId: 112,
        name: "Aceite, vinagre y sal",
        slug: "aceite-vinagre-y-sal",
        parentExternalId: 12,
      },
      {
        externalId: 115,
        name: "Especias",
        slug: "especias",
        parentExternalId: 12,
      },
    ]);
  });

  it("maps Mercadona products including trimmed previous_unit_price when discounted", () => {
    const products = parseMercadonaCategoryDetail(112, {
      id: 112,
      name: "Aceite, vinagre y sal",
      categories: [
        {
          id: 420,
          name: "Aceite de oliva",
          products: [
            {
              id: "4241",
              display_name: "Aceite de oliva 0,4º Hacendado",
              packaging: "Garrafa",
              thumbnail: "https://prod-mercadona.imgix.net/img.jpg",
              share_url: "https://tienda.mercadona.es/product/4241/aceite",
              price_instructions: {
                unit_size: 5,
                size_format: "l",
                unit_price: "16.25",
                previous_unit_price: "       16.75",
                price_decreased: true,
              },
            },
          ],
        },
      ],
    });

    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      supermarket: "mercadona",
      externalId: "4241",
      name: "Aceite de oliva 0,4º Hacendado",
      brand: "Hacendado",
      packagingText: "Garrafa 5 l",
      unitQuantity: 5,
      unitType: "l",
      providerCategoryExternalId: 112,
      regularPrice: 16.75,
      promoPrice: 16.25,
      isAvailable: true,
    });
  });

  it("marks Mercadona products with published=false as unavailable", () => {
    const products = parseMercadonaCategoryDetail(112, {
      id: 112,
      name: "Aceite, vinagre y sal",
      categories: [
        {
          id: 420,
          name: "Aceite de oliva",
          products: [
            {
              id: "9999",
              display_name: "Producto agotado Hacendado",
              published: false,
              price_instructions: {
                unit_size: 1,
                size_format: "l",
                unit_price: "2.50",
              },
            },
          ],
        },
      ],
    });

    expect(products).toHaveLength(1);
    expect(products[0].isAvailable).toBe(false);
  });
});

describe("MercadonaCollector", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries transient 429 responses via the shared HTTP client and marks canonical categories", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 12,
                name: "Aceite",
                categories: [{ id: 112, name: "Aceite de oliva" }],
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 112,
            name: "Aceite de oliva",
            categories: [
              {
                id: 420,
                name: "Aceite",
                products: [
                  {
                    id: "4241",
                    display_name: "Aceite de oliva Hacendado",
                    price_instructions: {
                      unit_size: 1,
                      size_format: "l",
                      unit_price: "6.50",
                    },
                  },
                ],
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const collector = new MercadonaCollector("mad1", 1, 0, 2);
    expect(collector.providesCanonicalCategories).toBe(true);

    const result = await collector.collect();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.categories).toHaveLength(2);
    expect(result.products).toHaveLength(1);
    expect(result.products[0].externalId).toBe("4241");
  });
});
