import { describe, expect, it } from "vitest";
import { classifyProductByRules } from "./category-rules";

describe("classifyProductByRules", () => {
  it("matches beer brands even when the title omits the word cerveza", () => {
    expect(
      classifyProductByRules({
        name: "Estrella Galicia Especial 6 x 330 ml",
        hint: "Food",
      }),
    ).toBe("cerveza");
  });

  it("classifies beers and wines into canonical beverage categories", () => {
    expect(
      classifyProductByRules({ name: "ARGUS Cerveza sin alcohol", hint: "Food" }),
    ).toBe("cerveza");

    expect(
      classifyProductByRules({
        name: "MEZQUIRIZ Vino rosado D.O. Navarra",
        hint: "Food",
      }),
    ).toBe("vino-y-espumosos");
  });

  it("classifies real Lidl catalog items across produce, dairy, prepared food, pasta, oil, and household", () => {
    expect(
      classifyProductByRules({
        name: "CARBONELL Aceite oliva virgen extra",
        hint: "Food",
      }),
    ).toBe("aceite-vinagre-y-sal");

    expect(
      classifyProductByRules({ name: "MILBONA Nata para cocinar", hint: "Food" }),
    ).toBe("mantequilla-y-nata");

    expect(
      classifyProductByRules({
        name: "chef select Ensalada 4 estaciones",
        hint: "Food",
      }),
    ).toBe("ensaladas-preparadas");

    expect(
      classifyProductByRules({ name: "CHEF SELECT Lasaña de carne", hint: "Food" }),
    ).toBe("platos-preparados");

    expect(
      classifyProductByRules({
        name: "Realvalle Milanesa de pollo rellena de pavo y queso",
        hint: "Food",
      }),
    ).toBe("hamburguesas-y-elaborados");

    expect(
      classifyProductByRules({ name: "COMBINO Hélices vegetales", hint: "Food" }),
    ).toBe("pasta-y-fideos");

    expect(
      classifyProductByRules({ name: "CIEN Gel de baño", hint: "Food" }),
    ).toBe("higiene-y-cuidado");

    expect(
      classifyProductByRules({
        name: "DOUSSY Perfumador floral para ropa",
        hint: "Food",
      }),
    ).toBe("ropa-y-vajilla");
  });

  it("uses Lidl wonCategoryPrimary hint for produce", () => {
    expect(
      classifyProductByRules({
        name: "Tomate pera granel",
        hint: "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Verduras",
      }),
    ).toBe("verdura");

    expect(
      classifyProductByRules({
        name: "Arándanos bandeja 250 g",
        hint: "Mundos de necesidad/Comida y cerca de la comida/Frutas y hortalizas/Fruta",
      }),
    ).toBe("fruta");
  });

  it("does not let broad hints or substrings like bipack/pet food misclassify products", () => {
    expect(
      classifyProductByRules({
        name: "CAMPO VIEJO Vino tinto crianza D.O.Ca. Rioja",
        hint: "Mundos de necesidad/Comida/Bebidas/Cervezas y vinos",
      }),
    ).toBe("vino-y-espumosos");

    expect(
      classifyProductByRules({
        name: "Realvalle Solomillo cerdo marinado bipack",
        hint: "Food",
      }),
    ).toBe("cerdo");

    expect(
      classifyProductByRules({
        name: "MAX & MILA'S WORLD Croquetas de pollo para gato",
        hint: "Food",
      }),
    ).toBe("gato-y-mascotas");

    expect(
      classifyProductByRules({ name: "DELUXE Gambón salvaje", hint: "Congelados" }),
    ).toBe("marisco");

    expect(
      classifyProductByRules({
        name: "DELUXE Tarrina de helado",
        hint: "Congelados",
      }),
    ).toBe("helados");

    expect(
      classifyProductByRules({ name: "EL ALMENDRO Turrón duro", hint: "Food" }),
    ).toBe("turrones-y-navidad");
  });

  it("falls back to otros when no rule matches or target slug is unavailable", () => {
    expect(
      classifyProductByRules({
        name: "Surtido misterioso edición limitada",
        hint: "Food",
      }),
    ).toBe("otros");

    expect(
      classifyProductByRules({ name: "Tomate pera", hint: "Food" }, new Set(["otros"])),
    ).toBe("otros");
  });

  it("prioritizes specific product types over incidental ingredient words and avoids substring collisions", () => {
    expect(
      classifyProductByRules({
        name: "Favorina Turrón de chocolate blanco con limón",
        hint: "Food",
      }),
    ).toBe("turrones-y-navidad");

    expect(
      classifyProductByRules({
        name: "FAVORINA Turrón de yema tostada con naranja",
        hint: "Food",
      }),
    ).toBe("turrones-y-navidad");

    expect(
      classifyProductByRules({
        name: "Favorina Turrón crujiente de chocolate con leche clásico",
        hint: "Food",
      }),
    ).toBe("turrones-y-navidad");

    expect(
      classifyProductByRules({ name: "Galletas de mantequilla", hint: "Food" }),
    ).toBe("cereales-y-galletas");

    expect(
      classifyProductByRules({
        name: "DELUXE Mini tarta de chocolate y pistacho",
        hint: "Food",
      }),
    ).toBe("bolleria-y-reposteria");

    expect(
      classifyProductByRules({ name: "- Panceta Duroc curada", hint: "Food" }),
    ).toBe("bacon-y-salchichas");

    expect(
      classifyProductByRules({ name: "FAVORINA Panettone clásico", hint: "Food" }),
    ).toBe("bolleria-y-reposteria");

    expect(
      classifyProductByRules({ name: "FAVORINA Barquillos", hint: "Food" }),
    ).toBe("cereales-y-galletas");

    expect(
      classifyProductByRules({
        name: "Realvalle Jamón cocido Duroc de cerdo",
        hint: "Food",
      }),
    ).toBe("jamon-cocido-y-fiambres");

    expect(
      classifyProductByRules({
        name: "- Lomo de cebo ibérico 50%",
        hint: "Food",
      }),
    ).toBe("jamon-y-embutido-curado");

    expect(
      classifyProductByRules({
        name: "DELUXE Jamoncito de cochinillo",
        hint: "Food",
      }),
    ).toBe("cerdo");

    expect(
      classifyProductByRules({
        name: "- Paleta entera para asar",
        hint: "Food",
      }),
    ).toBe("cerdo");
  });

  it("classifies cheeses, jams, nuts, desserts, shellfish, snacks, and processed tomato derivatives accurately", () => {
    expect(
      classifyProductByRules({
        name: "DELUXE Grana Padano Reserva D.O.P.",
        hint: "Comida/Lácteos y huevos",
      }),
    ).toBe("quesos");

    expect(
      classifyProductByRules({
        name: "DELUXE Camembert Normandía",
        hint: "Comida/Lácteos y huevos",
      }),
    ).toBe("quesos");

    expect(
      classifyProductByRules({
        name: "ALESTO Frutos secos sin cáscara",
        hint: "Comida/Cereales y galletas",
      }),
    ).toBe("frutos-secos");

    expect(
      classifyProductByRules({
        name: "MARIBEL Mermelada",
        hint: "Comida/Cereales y galletas",
      }),
    ).toBe("mermelada-miel-y-azucar");

    expect(
      classifyProductByRules({
        name: "DELUXE Soufflé",
        hint: "Comida/Pizzas y postres",
      }),
    ).toBe("bolleria-y-reposteria");

    expect(
      classifyProductByRules({
        name: "Tronco de Navidad",
        hint: "Comida/Pizzas y postres",
      }),
    ).toBe("bolleria-y-reposteria");

    expect(
      classifyProductByRules({ name: "- Percebes cocidos", hint: "Congelados" }),
    ).toBe("marisco");

    expect(
      classifyProductByRules({ name: "- Nécoras cocidas", hint: "Congelados" }),
    ).toBe("marisco");

    expect(
      classifyProductByRules({ name: "Tomate frito estilo casero", hint: "Food" }),
    ).toBe("salsas-y-tomate");

    expect(
      classifyProductByRules({ name: "Tomate triturado natural", hint: "Food" }),
    ).toBe("salsas-y-tomate");

    expect(
      classifyProductByRules({ name: "Zumo de tomate", hint: "Food" }),
    ).toBe("zumos");

    expect(
      classifyProductByRules({ name: "Mermelada de tomate", hint: "Food" }),
    ).toBe("mermelada-miel-y-azucar");

    expect(
      classifyProductByRules({ name: "Tomate ensalada granel", hint: "Food" }),
    ).toBe("verdura");

    expect(
      classifyProductByRules({ name: "- Mortadela con trufa", hint: "Food" }),
    ).toBe("jamon-cocido-y-fiambres");

    expect(
      classifyProductByRules({
        name: "- Jamón duroc cocido con trufa",
        hint: "Food",
      }),
    ).toBe("jamon-cocido-y-fiambres");

    expect(
      classifyProductByRules({
        name: "- Solomillo de cerdo con boletus y trufa",
        hint: "Food",
      }),
    ).toBe("cerdo");

    expect(
      classifyProductByRules({ name: "SNACK DAY Chips trufa", hint: "Food" }),
    ).toBe("patatas-fritas-y-snacks");

    expect(
      classifyProductByRules({
        name: "SNACK DAY Chips con miel y picante",
        hint: "Food",
      }),
    ).toBe("patatas-fritas-y-snacks");

    expect(
      classifyProductByRules({ name: "Snickers / Mars", hint: "Food" }),
    ).toBe("chocolate");
  });
});
