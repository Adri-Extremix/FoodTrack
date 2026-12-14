import { describe, expect, it } from "vitest";
import { getProductSearchRank } from "./search-rank";

describe("getProductSearchRank", () => {
  it("ranks exact and fresh primary matches ahead of processed derivatives and mid-name hits", () => {
    const exactMatch = getProductSearchRank(
      {
        name: "Limones",
        brand: null,
        categoryName: "Fruta",
        categorySlug: "fruta",
        parentCategoryName: "Fruta y verdura",
      },
      "limon",
    );

    const freshStart = getProductSearchRank(
      {
        name: "Tomate pera granel",
        brand: null,
        categoryName: "Verdura",
        categorySlug: "verdura",
        parentCategoryName: "Fruta y verdura",
      },
      "tomate",
    );

    const processedStart = getProductSearchRank(
      {
        name: "Tomate frito Hacendado",
        brand: "Hacendado",
        categoryName: "Salsas y tomate",
        categorySlug: "salsas-y-tomate",
        parentCategoryName: "Despensa",
      },
      "tomate",
    );

    const cannedStart = getProductSearchRank(
      {
        name: "Tomate triturado Hacendado",
        brand: "Hacendado",
        categoryName: "Salsas y tomate",
        categorySlug: "salsas-y-tomate",
        parentCategoryName: "Despensa",
      },
      "tomate",
    );

    const midNameHit = getProductSearchRank(
      {
        name: "Salsa de tomate con Albahaca Hacendado",
        brand: "Hacendado",
        categoryName: "Salsas y tomate",
        categorySlug: "salsas-y-tomate",
        parentCategoryName: "Despensa",
      },
      "tomate",
    );

    expect(exactMatch).toBe(0);
    expect(freshStart).toBeGreaterThanOrEqual(0);
    expect(freshStart).toBeLessThan(processedStart);
    expect(freshStart).toBeLessThan(cannedStart);
    expect(processedStart).toBeLessThan(midNameHit);
  });

  it("does not mix unrelated products through category or parent category names", () => {
    const appleJuiceInTomatoCategory = getProductSearchRank(
      {
        name: "Zumo de manzana Hacendado",
        brand: "Hacendado",
        categoryName: "Tomate y otros sabores",
        categorySlug: "tomate-y-otros-sabores",
        parentCategoryName: "Zumos",
      },
      "tomate",
    );

    const pistoInTomatoCategory = getProductSearchRank(
      {
        name: "Fritada pisto Hacendado",
        brand: "Hacendado",
        categoryName: "Tomate",
        categorySlug: "tomate",
        parentCategoryName: "Conservas, caldos y cremas",
      },
      "tomate",
    );

    const sausagesInCheeseParent = getProductSearchRank(
      {
        name: "Salchichas cocidas estilo Frankfurt",
        brand: "Hacendado",
        categoryName: "Bacón y salchichas",
        categorySlug: "bacon-y-salchichas",
        parentCategoryName: "Charcutería y quesos",
      },
      "queso",
    );

    const oatDrinkInMilkCategory = getProductSearchRank(
      {
        name: "Bebida de avena sin azúcar",
        brand: "Hacendado",
        categoryName: "Leche y bebidas vegetales",
        categorySlug: "leche-y-bebidas-vegetales",
        parentCategoryName: "Huevos, leche y mantequilla",
      },
      "leche",
    );

    expect(appleJuiceInTomatoCategory).toBe(-1);
    expect(pistoInTomatoCategory).toBe(-1);
    expect(sausagesInCheeseParent).toBe(-1);
    expect(oatDrinkInMilkCategory).toBe(-1);
  });

  it("respects word boundaries and ñ so pan does not match pañuelos or pañales and naranja beats naranjada", () => {
    const bread = getProductSearchRank(
      {
        name: "Pan de molde blanco Hacendado",
        brand: "Hacendado",
        categoryName: "Pan",
        categorySlug: "pan",
        parentCategoryName: "Panadería y desayuno",
      },
      "pan",
    );

    const tissues = getProductSearchRank(
      {
        name: "Pañuelos de papel Extra Suaves Bosque Verde",
        brand: "Bosque Verde",
        categoryName: "Papel higiénico y celulosa",
        categorySlug: "papel-higienico-y-celulosa",
        parentCategoryName: "Limpieza y hogar",
      },
      "pan",
    );

    const diapers = getProductSearchRank(
      {
        name: "Pañales bebé talla 3 Deliplus",
        brand: "Deliplus",
        categoryName: "Toallitas y pañales",
        categorySlug: "toallitas-y-panales",
        parentCategoryName: "Bebé",
      },
      "pan",
    );

    const oranges = getProductSearchRank(
      {
        name: "Naranjas",
        brand: null,
        categoryName: "Fruta",
        categorySlug: "fruta",
        parentCategoryName: "Fruta y verdura",
      },
      "naranja",
    );

    const orangeade = getProductSearchRank(
      {
        name: "Naranjada natural sin gas light Don Simón",
        brand: "Don Simón",
        categoryName: "Refresco de té y sin gas",
        categorySlug: "refresco-de-te-y-sin-gas",
        parentCategoryName: "Agua y refrescos",
      },
      "naranja",
    );

    expect(bread).toBeGreaterThanOrEqual(0);
    expect(tissues).toBe(-1);
    expect(diapers).toBe(-1);
    expect(oranges).toBeGreaterThanOrEqual(0);
    expect(orangeade).toBeGreaterThan(oranges);
  });

  it("supports accent-insensitive multi-token matching across name and brand plus typeahead prefixes", () => {
    const brandCombo = getProductSearchRank(
      {
        name: "Yogur natural",
        brand: "Danone",
        categoryName: "Yogures",
        parentCategoryName: "Postres y yogures",
      },
      "yogúr danone",
    );

    const enyeExact = getProductSearchRank(
      {
        name: "Champiñón laminado",
        brand: null,
        categoryName: "Verdura",
        categorySlug: "verdura",
        parentCategoryName: "Fruta y verdura",
      },
      "champinon",
    );

    const typeahead = getProductSearchRank(
      {
        name: "Tomate pera",
        brand: null,
        categoryName: "Verdura",
        categorySlug: "verdura",
        parentCategoryName: "Fruta y verdura",
      },
      "toma",
    );

    const friedSpecific = getProductSearchRank(
      {
        name: "Tomate frito Hacendado",
        brand: "Hacendado",
        categoryName: "Otras salsas",
        categorySlug: "otras-salsas",
        parentCategoryName: "Aceite, especias y salsas",
      },
      "tomate frito",
    );

    const freshForFriedQuery = getProductSearchRank(
      {
        name: "Tomate pera",
        brand: null,
        categoryName: "Verdura",
        categorySlug: "verdura",
        parentCategoryName: "Fruta y verdura",
      },
      "tomate frito",
    );

    expect(brandCombo).toBeGreaterThanOrEqual(0);
    expect(enyeExact).toBeGreaterThanOrEqual(0);
    expect(typeahead).toBeGreaterThanOrEqual(0);
    expect(friedSpecific).toBeGreaterThanOrEqual(0);
    expect(freshForFriedQuery).toBe(-1);
  });

  it("returns -1 when any token does not match", () => {
    const rank = getProductSearchRank(
      {
        name: "Leche semidesnatada",
        brand: "Hacendado",
        categoryName: "Leche",
        parentCategoryName: null,
      },
      "leche almendra",
    );
    expect(rank).toBe(-1);
  });
});
