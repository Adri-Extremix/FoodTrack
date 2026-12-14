import { describe, expect, it } from "vitest";
import { isCanonicalAssignableSlug } from "@/domain/taxonomy";
import { translateLidlCategory } from "./lidl-categories";
import {
  MERCADONA_CATEGORY_MAP,
  translateMercadonaCategory,
} from "./mercadona-categories";

describe("Mercadona category translator", () => {
  it("maps every configured Mercadona ID to a valid canonical assignable slug", () => {
    const entries = Object.entries(MERCADONA_CATEGORY_MAP);
    expect(entries.length).toBeGreaterThanOrEqual(150);

    for (const [, slug] of entries) {
      expect(isCanonicalAssignableSlug(slug)).toBe(true);
    }
  });

  it("resolves ambiguous Mercadona categories cleanly into canonical slugs", () => {
    expect(translateMercadonaCategory(29)).toBe("verdura");
    expect(translateMercadonaCategory(126)).toBe("salsas-y-tomate");
    expect(translateMercadonaCategory(117)).toBe("salsas-y-tomate");
    expect(translateMercadonaCategory(98)).toBe("zumos");
    expect(translateMercadonaCategory(138)).toBe("pizzas");
    expect(translateMercadonaCategory(151)).toBe("pizzas");
    expect(translateMercadonaCategory(145)).toBe("congelados");
    expect(translateMercadonaCategory(32)).toBe("marisco");
    expect(translateMercadonaCategory(150)).toBe("marisco");
    expect(translateMercadonaCategory(999999)).toBeNull();
    expect(translateMercadonaCategory(null)).toBeNull();
  });
});

describe("Lidl category translator", () => {
  it("translates specific leaf segments and leaves broad hints to rules", () => {
    expect(
      translateLidlCategory(
        "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
      ),
    ).toBe("verdura");
    expect(
      translateLidlCategory(
        "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Fruta",
      ),
    ).toBe("fruta");
    expect(
      translateLidlCategory("Mundos de necesidad/Comida/Lácteos/Quesos"),
    ).toBe("quesos");
    expect(translateLidlCategory("Food")).toBeNull();
    expect(
      translateLidlCategory("Mundos de necesidad/Comida/Bebidas/Cervezas y vinos"),
    ).toBeNull();
  });
});
