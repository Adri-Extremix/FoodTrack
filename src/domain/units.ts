import type { UnitType } from "./types";

export interface NormalizedUnit {
  unitQuantity: number;
  unitType: UnitType;
}

export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function slugify(input: string): string {
  return normalizeText(input)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function roundQuantity(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function parseLocaleNumber(raw: string): number {
  return Number.parseFloat(raw.replace(",", "."));
}

function toBaseUnit(amount: number, rawUnit: string): NormalizedUnit | null {
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const unit = rawUnit.toLowerCase();

  if (unit === "kg" || unit === "kilo" || unit === "kilos") {
    return { unitQuantity: roundQuantity(amount), unitType: "kg" };
  }
  if (unit === "g" || unit === "gr" || unit === "grs" || unit === "gramos") {
    return { unitQuantity: roundQuantity(amount / 1000), unitType: "kg" };
  }
  if (unit === "l" || unit === "lt" || unit === "litro" || unit === "litros") {
    return { unitQuantity: roundQuantity(amount), unitType: "l" };
  }
  if (unit === "cl") {
    return { unitQuantity: roundQuantity(amount / 100), unitType: "l" };
  }
  if (unit === "ml") {
    return { unitQuantity: roundQuantity(amount / 1000), unitType: "l" };
  }
  if (
    unit === "ud" ||
    unit === "uds" ||
    unit === "u" ||
    unit === "unidad" ||
    unit === "unidades" ||
    unit === "paquete" ||
    unit === "paquetes" ||
    unit === "lv"
  ) {
    return { unitQuantity: roundQuantity(amount), unitType: "unit" };
  }
  if (unit === "dc" || unit === "docena") {
    return { unitQuantity: roundQuantity(amount * 12), unitType: "unit" };
  }

  return null;
}

export function parsePackaging(
  packagingText: string | null | undefined,
): NormalizedUnit | null {
  if (!packagingText) {
    return null;
  }

  const normalized = normalizeText(packagingText)
    // Fix occasional Lidl typos like "200r gr"
    .replace(/(\d)r\s+(grs?|g)\b/g, "$1 $2");

  // Reject ambiguous multi-variant slash lists like "150/75 ml" or "400/50/450/75 ml"
  // so we don't compute a misleading unit price from only the last number.
  if (/\d+(?:[.,]\d+)?\s*\/\s*\d+(?:[.,]\d+)?/.test(normalized)) {
    return null;
  }

  // Multipack format: e.g. "6 x 330 ml", "4x125g"
  const multipackMatch = normalized.match(
    /(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*)?(kg|kilos?|grs?|g|ml|cl|lt|litros?|l|uds?|unidades?|paquetes?|u)\b/,
  );
  if (multipackMatch) {
    const count = Number.parseInt(multipackMatch[1], 10);
    const eachAmount = parseLocaleNumber(multipackMatch[2]);
    return toBaseUnit(count * eachAmount, multipackMatch[3]);
  }

  // Single quantity format: e.g. "700 g", "1,5 l", "5 / l", "500/ml", "12 uds", "6 paquetes"
  const singleMatch = normalized.match(
    /(\d+(?:[.,]\d+)?)\s*(?:\/\s*)?(kg|kilos?|grs?|g|ml|cl|lt|litros?|l|uds?|unidades?|paquetes?|u|dc)\b/,
  );
  if (singleMatch) {
    const amount = parseLocaleNumber(singleMatch[1]);
    return toBaseUnit(amount, singleMatch[2]);
  }

  // Bare unit format used on bulk items: e.g. "kg" or "l"
  if (normalized === "kg" || normalized === "l" || normalized === "ud") {
    return toBaseUnit(1, normalized);
  }

  return null;
}

export function normalizeMercadonaUnit(
  unitSize: number | null | undefined,
  sizeFormat: string | null | undefined,
): NormalizedUnit | null {
  if (unitSize === null || unitSize === undefined || !sizeFormat) {
    return null;
  }

  return toBaseUnit(unitSize, sizeFormat);
}
