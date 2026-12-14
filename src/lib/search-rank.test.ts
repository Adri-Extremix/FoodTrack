import { describe, expect, it } from "vitest";
import { getProductSearchRank } from "./search-rank";

describe("getProductSearchRank", () => {
  it("ranks name prefix matches ahead of mid-name, brand, and category-only matches", () => {
    const query = "leche";

    const prefixHit = getProductSearchRank(
      {
        name: "Leche entera Hacendado",
        brand: "Hacendado",
        categoryName: "Leche y bebidas vegetales",
        parentCategoryName: "Huevos, leche y mantequilla",
      },
      query,
    );

    const midNameHit = getProductSearchRank(
      {
        name: "Chocolate con leche",
        brand: "Hacendado",
        categoryName: "Chocolates",
        parentCategoryName: "Azúcar, caramelos y chocolate",
      },
      query,
    );

    const categoryOnlyHit = getProductSearchRank(
      {
        name: "Bebida de avena sin azúcar",
        brand: "Hacendado",
        categoryName: "Leche y bebidas vegetales",
        parentCategoryName: "Huevos, leche y mantequilla",
      },
      query,
    );

    expect(prefixHit).toBe(0);
    expect(midNameHit).toBe(1);
    expect(categoryOnlyHit).toBe(3);
    expect(prefixHit).toBeLessThan(midNameHit);
    expect(midNameHit).toBeLessThan(categoryOnlyHit);
  });

  it("supports accent-insensitive multi-token matching across name and brand", () => {
    const rank = getProductSearchRank(
      {
        name: "Yogur natural",
        brand: "Danone",
        categoryName: "Yogures",
        parentCategoryName: "Postres y yogures",
      },
      "yogúr danone",
    );
    expect(rank).toBe(2);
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
