import { MAX_COMPARE_PRODUCTS } from "@/domain/comparison";
import type { Supermarket, UnitType } from "@/domain/types";
import type { ProductListItem } from "./formatters";

export const COMPARE_SELECTION_STORAGE_KEY = "foodtrack:compare-selection:v1";
const COMPARE_SELECTION_EVENT = "foodtrack:compare-selection-change";
const EMPTY_SELECTION: CompareSelectionItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: CompareSelectionItem[] = EMPTY_SELECTION;

const VALID_SUPERMARKETS = new Set<Supermarket>([
  "mercadona",
  "lidl",
  "dia",
  "ahorramas",
]);

const VALID_UNIT_TYPES = new Set<UnitType>(["kg", "l", "unit"]);

export interface CompareSelectionItem {
  id: string;
  name: string;
  supermarket: Supermarket;
  imageUrl: string | null;
  effectivePrice: number | null;
  unitPrice: number | null;
  unitType: UnitType | null;
  packagingText: string | null;
}

export function toCompareSelectionItem(
  product: Pick<
    ProductListItem,
    | "id"
    | "name"
    | "supermarket"
    | "imageUrl"
    | "effectivePrice"
    | "unitPrice"
    | "unitType"
    | "packagingText"
  >,
): CompareSelectionItem {
  return {
    id: product.id,
    name: product.name,
    supermarket: product.supermarket,
    imageUrl: product.imageUrl,
    effectivePrice: product.effectivePrice,
    unitPrice: product.unitPrice,
    unitType: product.unitType,
    packagingText: product.packagingText,
  };
}

export function toggleCompareItem(
  current: CompareSelectionItem[],
  item: CompareSelectionItem,
  max: number = MAX_COMPARE_PRODUCTS,
): { next: CompareSelectionItem[]; status: "added" | "removed" | "full" } {
  const exists = current.some((entry) => entry.id === item.id);
  if (exists) {
    return {
      next: current.filter((entry) => entry.id !== item.id),
      status: "removed",
    };
  }
  if (current.length >= max) {
    return { next: current, status: "full" };
  }
  return {
    next: [...current, item],
    status: "added",
  };
}

function isValidSelectionItem(value: unknown): value is CompareSelectionItem {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || record.id.trim().length === 0) {
    return false;
  }
  if (typeof record.name !== "string" || record.name.trim().length === 0) {
    return false;
  }
  if (
    typeof record.supermarket !== "string" ||
    !VALID_SUPERMARKETS.has(record.supermarket as Supermarket)
  ) {
    return false;
  }
  if (
    record.unitType !== null &&
    record.unitType !== undefined &&
    (typeof record.unitType !== "string" ||
      !VALID_UNIT_TYPES.has(record.unitType as UnitType))
  ) {
    return false;
  }
  return true;
}

export function parseStoredCompareSelection(
  raw: string | null,
): CompareSelectionItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: CompareSelectionItem[] = [];
    for (const entry of parsed) {
      if (!isValidSelectionItem(entry)) continue;
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      result.push({
        id: entry.id,
        name: entry.name,
        supermarket: entry.supermarket,
        imageUrl: typeof entry.imageUrl === "string" ? entry.imageUrl : null,
        effectivePrice:
          typeof entry.effectivePrice === "number" &&
          Number.isFinite(entry.effectivePrice)
            ? entry.effectivePrice
            : null,
        unitPrice:
          typeof entry.unitPrice === "number" &&
          Number.isFinite(entry.unitPrice)
            ? entry.unitPrice
            : null,
        unitType: entry.unitType ?? null,
        packagingText:
          typeof entry.packagingText === "string" ? entry.packagingText : null,
      });
      if (result.length >= MAX_COMPARE_PRODUCTS) break;
    }
    return result;
  } catch {
    return [];
  }
}

export function readCompareSelection(): CompareSelectionItem[] {
  if (typeof window === "undefined") return EMPTY_SELECTION;
  try {
    const raw = window.sessionStorage.getItem(COMPARE_SELECTION_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    cachedParsed = parseStoredCompareSelection(raw);
    return cachedParsed;
  } catch {
    return EMPTY_SELECTION;
  }
}

export function getServerCompareSelectionSnapshot(): CompareSelectionItem[] {
  return EMPTY_SELECTION;
}

export function subscribeCompareSelection(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === COMPARE_SELECTION_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener(COMPARE_SELECTION_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(COMPARE_SELECTION_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function writeCompareSelection(items: CompareSelectionItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.sessionStorage.removeItem(COMPARE_SELECTION_STORAGE_KEY);
      cachedRaw = null;
      cachedParsed = EMPTY_SELECTION;
    } else {
      const serialized = JSON.stringify(items);
      window.sessionStorage.setItem(COMPARE_SELECTION_STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedParsed = items;
    }
    window.dispatchEvent(new Event(COMPARE_SELECTION_EVENT));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
