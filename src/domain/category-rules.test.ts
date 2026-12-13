import { describe, expect, it } from "vitest";
import { classifyProductByRules } from "./category-rules";

const sampleSlugs = new Set([
  "otros",
  "fruta",
  "verdura",
  "lechuga-y-ensalada-preparada",
  "cerveza",
  "cerveza-sin-alcohol",
  "vino-rosado",
  "vino-tinto",
  "leche-y-bebidas-vegetales",
  "mantequilla-y-margarina",
  "aceite-vinagre-y-sal",
  "queso",
  "aves-y-pollo",
  "empanados-y-elaborados",
  "platos-preparados-calientes",
  "pasta-y-fideos",
  "gel-y-jabon-de-manos",
  "detergente-y-suavizante-ropa",
  "cerdo",
  "gato",
  "perro",
  "marisco-32",
  "helados",
  "turrones",
]);

describe("classifyProductByRules", () => {
  it("matches beer brands even when the title omits the word cerveza", () => {
    const slug = classifyProductByRules(
      { name: "Estrella Galicia Especial 6 x 330 ml", hint: "Food" },
      sampleSlugs,
    );
    expect(slug).toBe("cerveza");
  });

  it("distinguishes non-alcoholic beer and rosé wine from generic beer/red wine", () => {
    expect(
      classifyProductByRules(
        { name: "ARGUS Cerveza sin alcohol", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("cerveza-sin-alcohol");

    expect(
      classifyProductByRules(
        { name: "MEZQUIRIZ Vino rosado D.O. Navarra", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("vino-rosado");
  });

  it("classifies real Lidl catalog items across produce, dairy, prepared food, pasta, oil, and household", () => {
    expect(
      classifyProductByRules(
        { name: "CARBONELL Aceite oliva virgen extra", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("aceite-vinagre-y-sal");

    expect(
      classifyProductByRules(
        { name: "MILBONA Nata para cocinar", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("mantequilla-y-margarina");

    expect(
      classifyProductByRules(
        { name: "chef select Ensalada 4 estaciones", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("lechuga-y-ensalada-preparada");

    expect(
      classifyProductByRules(
        { name: "CHEF SELECT Lasaña de carne", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("platos-preparados-calientes");

    expect(
      classifyProductByRules(
        {
          name: "Realvalle Milanesa de pollo rellena de pavo y queso",
          hint: "Food",
        },
        sampleSlugs,
      ),
    ).toBe("empanados-y-elaborados");

    expect(
      classifyProductByRules(
        { name: "COMBINO Hélices vegetales", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("pasta-y-fideos");

    expect(
      classifyProductByRules(
        { name: "CIEN Gel de baño", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("gel-y-jabon-de-manos");

    expect(
      classifyProductByRules(
        { name: "DOUSSY Perfumador floral para ropa", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("detergente-y-suavizante-ropa");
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

  it("does not let broad hints or substrings like bipack/pet food misclassify products", () => {
    expect(
      classifyProductByRules(
        {
          name: "CAMPO VIEJO Vino tinto crianza D.O.Ca. Rioja",
          hint: "Mundos de necesidad/Comida/Bebidas/Cervezas y vinos",
        },
        sampleSlugs,
      ),
    ).toBe("vino-tinto");

    expect(
      classifyProductByRules(
        { name: "Realvalle Solomillo cerdo marinado bipack", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("cerdo");

    expect(
      classifyProductByRules(
        { name: "MAX & MILA'S WORLD Croquetas de pollo para gato", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("gato");

    expect(
      classifyProductByRules(
        { name: "DELUXE Gambón salvaje", hint: "Congelados" },
        sampleSlugs,
      ),
    ).toBe("marisco-32");

    expect(
      classifyProductByRules(
        { name: "DELUXE Tarrina de helado", hint: "Congelados" },
        sampleSlugs,
      ),
    ).toBe("helados");

    expect(
      classifyProductByRules(
        { name: "EL ALMENDRO Turrón duro", hint: "Food" },
        sampleSlugs,
      ),
    ).toBe("turrones");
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
