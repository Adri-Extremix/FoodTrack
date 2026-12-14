import { normalizeText } from "@/domain/units";

export interface SearchableProductFields {
  name: string;
  brand: string | null;
  categoryName: string;
  parentCategoryName: string | null;
}

/**
 * Ranks how directly a product matches a search query so name/brand hits
 * appear ahead of incidental category-only matches before tie-breaking by sort.
 *
 * 0: normalized name starts with the full normalized query
 * 1: all tokens match in product name
 * 2: all tokens match in product name + brand
 * 3: all tokens match only when including category / parent category
 * -1: no match
 */
export function getProductSearchRank(
  fields: SearchableProductFields,
  rawQuery: string,
): number {
  const normalizedQuery = normalizeText(rawQuery);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;

  const normName = normalizeText(fields.name);
  if (normName.startsWith(normalizedQuery)) {
    return 0;
  }
  if (tokens.every((token) => normName.includes(token))) {
    return 1;
  }

  const normNameBrand = fields.brand
    ? `${normName} ${normalizeText(fields.brand)}`
    : normName;
  if (tokens.every((token) => normNameBrand.includes(token))) {
    return 2;
  }

  const normAll = `${normNameBrand} ${normalizeText(fields.categoryName)} ${normalizeText(fields.parentCategoryName ?? "")}`;
  if (tokens.every((token) => normAll.includes(token))) {
    return 3;
  }

  return -1;
}
