import { describe, expect, it } from "vitest";
import { normalizeMercadonaUnit, parsePackaging, slugify } from "./units";

describe("slugify", () => {
  it("strips accents, punctuation, and lowercases into URL-safe slugs", () => {
    expect(slugify("Aceite, especias y salsas")).toBe(
      "aceite-especias-y-salsas",
    );
    expect(slugify("Azúcar, caramelos y chocolate")).toBe(
      "azucar-caramelos-y-chocolate",
    );
    expect(slugify("  Panadería y pastelería  ")).toBe(
      "panaderia-y-pasteleria",
    );
  });
});

describe("parsePackaging", () => {
  it("parses grams and kilograms into kg", () => {
    expect(parsePackaging("700 g")).toEqual({
      unitQuantity: 0.7,
      unitType: "kg",
    });
    expect(parsePackaging("1 kg")).toEqual({
      unitQuantity: 1,
      unitType: "kg",
    });
    expect(parsePackaging("250 gr")).toEqual({
      unitQuantity: 0.25,
      unitType: "kg",
    });
    expect(parsePackaging("kg")).toEqual({
      unitQuantity: 1,
      unitType: "kg",
    });
  });

  it("parses milliliters, centiliters, and liters into l", () => {
    expect(parsePackaging("1,5 l")).toEqual({
      unitQuantity: 1.5,
      unitType: "l",
    });
    expect(parsePackaging("330 ml")).toEqual({
      unitQuantity: 0.33,
      unitType: "l",
    });
    expect(parsePackaging("33 cl")).toEqual({
      unitQuantity: 0.33,
      unitType: "l",
    });
  });

  it("parses multipacks accurately", () => {
    expect(parsePackaging("6 x 330 ml")).toEqual({
      unitQuantity: 1.98,
      unitType: "l",
    });
    expect(parsePackaging("4 x 125 g")).toEqual({
      unitQuantity: 0.5,
      unitType: "kg",
    });
  });

  it("parses unit counts and returns null for unknown text", () => {
    expect(parsePackaging("12 uds")).toEqual({
      unitQuantity: 12,
      unitType: "unit",
    });
    expect(parsePackaging("6 paquetes")).toEqual({
      unitQuantity: 6,
      unitType: "unit",
    });
    expect(parsePackaging("1 paquete")).toEqual({
      unitQuantity: 1,
      unitType: "unit",
    });
    expect(parsePackaging("Paquete")).toBeNull();
    expect(parsePackaging(null)).toBeNull();
    expect(parsePackaging("Aprox.")).toBeNull();
  });

  it("parses Lidl slash-separated formats and rejects ambiguous multi-variant sizes", () => {
    expect(parsePackaging("5 / l")).toEqual({
      unitQuantity: 5,
      unitType: "l",
    });
    expect(parsePackaging("500/ml")).toEqual({
      unitQuantity: 0.5,
      unitType: "l",
    });
    expect(parsePackaging("150 /g")).toEqual({
      unitQuantity: 0.15,
      unitType: "kg",
    });
    expect(parsePackaging("75 cl/cl")).toEqual({
      unitQuantity: 0.75,
      unitType: "l",
    });
    expect(parsePackaging("200r gr")).toEqual({
      unitQuantity: 0.2,
      unitType: "kg",
    });
    expect(parsePackaging("150/75 ml")).toBeNull();
    expect(parsePackaging("400/50/450/75 ml")).toBeNull();
  });
});

describe("normalizeMercadonaUnit", () => {
  it("normalizes Mercadona unit_size and size_format", () => {
    expect(normalizeMercadonaUnit(5, "l")).toEqual({
      unitQuantity: 5,
      unitType: "l",
    });
    expect(normalizeMercadonaUnit(500, "g")).toEqual({
      unitQuantity: 0.5,
      unitType: "kg",
    });
    expect(normalizeMercadonaUnit(1, "dc")).toEqual({
      unitQuantity: 12,
      unitType: "unit",
    });
    expect(normalizeMercadonaUnit(null, "kg")).toBeNull();
  });
});
