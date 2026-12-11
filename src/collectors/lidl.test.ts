import { describe, expect, it } from "vitest";
import { parseLidlOffersHtml } from "./lidl";

function encodeAttr(obj: unknown): string {
  return JSON.stringify(obj).replaceAll('"', "&quot;");
}

describe("parseLidlOffersHtml", () => {
  it("skips Lidl-Plus-only products without general price.price", () => {
    const lidlPlusOnly = {
      productId: 1001,
      fullTitle: "Naranja nacional malla 3 kg",
      price: { currencyCode: "EUR" },
      lidlPlus: [{ price: { price: 0.95 }, lidlPlusText: "Con Lidl Plus" }],
    };

    const html = `<div data-grid-data="${encodeAttr(lidlPlusOnly)}"></div>`;
    expect(parseLidlOffersHtml(html)).toEqual([]);
  });

  it("extracts discounted offer with oldPrice and validity dates", () => {
    const discounted = {
      productId: 11029692,
      fullTitle: "Tomate pera granel",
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

    const html = `<div data-grid-data="${encodeAttr(discounted)}"></div>`;
    const products = parseLidlOffersHtml(html);

    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      supermarket: "lidl",
      externalId: "11029692",
      name: "Tomate pera granel",
      productUrl: "https://www.lidl.es/p/tomate-pera-granel/p11029692",
      packagingText: "1 kg",
      unitQuantity: 1,
      unitType: "kg",
      providerCategoryHint:
        "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
      regularPrice: 1.99,
      promoPrice: 1.39,
      promoValidFrom: new Date(1796598000 * 1000),
      promoValidUntil: new Date(1797202799 * 1000),
    });
  });

  it("extracts single-price product as regularPrice without promoPrice", () => {
    const singlePrice = {
      productId: 11150946,
      fullTitle: "Arándanos bandeja 250 g",
      price: {
        price: 3.59,
        packaging: { text: "250 g" },
      },
      storeStartDate: null,
      storeEndDate: null,
    };

    const html = `<div data-grid-data="${encodeAttr(singlePrice)}"></div>`;
    const products = parseLidlOffersHtml(html);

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
