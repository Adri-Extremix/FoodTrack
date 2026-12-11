import { describe, expect, it } from "vitest";
import { classifyProductByRules } from "./category-rules";

const sampleSlugs = new Set([
  "otros",
  "fruta",
  "verdura",
  "cerveza",
  "leche-y-bebidas-vegetales",
  "aceite-vinagre-y-sal",
  "queso",
  "aves-y-pollo",
]);

describe("classifyProductByRules", () => {
  it("matches beer brands even when the title omits the word cerveza", () => {
    const slug = classifyProductByRules(
      { name: "Estrella Galicia Especial 6 x 330 ml", hint: "Food" },
      sampleSlugs,
    );
    expect(slug).toBe("cerveza");
  });

  it("uses Lidl wonCategoryPrimary hint for produce", () => {
    expect(
      classifyProductByRules(
        {
          name: "Tomate pera granel",
          hint: "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
        },
        sampleSlugs,
      ),
    ).toBe("verdura");

    expect(
      classifyProductByRules(
        {
          name: "Arándanos bandeja 250 g",
          hint: "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Fruta",
        },
        sampleSlugs,
      ),
    ).toBe("fruta");
  });

  it("falls back to otros when no rule matches or target slug does not exist", () => {
    expect(
      classifyProductByRules(
        { name: "Surtido misterioso edición limitada", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("otros");
  });
});
