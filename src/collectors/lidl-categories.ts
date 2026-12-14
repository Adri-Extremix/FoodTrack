import type { CanonicalCategorySlug } from "@/domain/taxonomy";
import { normalizeText } from "@/domain/units";

const LIDL_LEAF_CATEGORY_MAP: Readonly<Record<string, CanonicalCategorySlug>> =
  {
    verduras: "verdura",
    hortalizas: "verdura",
    "frutas y hortalizas": "verdura",
    fruta: "fruta",
    frutas: "fruta",
    cerveza: "cerveza",
    cervezas: "cerveza",
    queso: "quesos",
    quesos: "quesos",
    leche: "leche-y-bebidas-vegetales",
    huevos: "huevos",
    pan: "pan",
    panaderia: "pan",
    bolleria: "bolleria-y-reposteria",
    helados: "helados",
    pizzas: "pizzas",
    pescado: "pescado",
    marisco: "marisco",
  };

/**
 * Translates specific Lidl `wonCategoryPrimary` leaf segments into canonical
 * FoodTrack categories. Returns null for broad/generic hints (like "Food" or
 * "Vinos y cervezas") so product-title rules decide the exact category.
 */
export function translateLidlCategory(
  hint: string | null | undefined,
): CanonicalCategorySlug | null {
  if (!hint) {
    return null;
  }
  const leafSegment = normalizeText(hint.split("/").pop() ?? "");
  if (!leafSegment) {
    return null;
  }
  return LIDL_LEAF_CATEGORY_MAP[leafSegment] ?? null;
}
