import type { CanonicalCategorySlug } from "@/domain/taxonomy";
import { normalizeText } from "@/domain/units";

export interface SearchableProductFields {
  name: string;
  brand: string | null;
  categoryName: string;
  categorySlug?: string | null;
  parentCategoryName: string | null;
}

const FRESH_PRIMARY_CATEGORY_SLUGS = new Set<string>([
  "verdura",
  "fruta",
  "huevos",
  "pollo-y-aves",
  "cerdo",
  "vacuno-y-otras-carnes",
  "pescado",
  "marisco",
  "pan",
] satisfies CanonicalCategorySlug[]);

function normalizePreserveEnye(input: string): string {
  return input
    .replace(/ñ/gi, "\uE000")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uE000/g, "ñ")
    .toLowerCase()
    .trim();
}

function tokenize(normalized: string): string[] {
  return normalized.split(/[^a-z0-9ñ]+/).filter(Boolean);
}

function isExactOrPluralWord(word: string, token: string): boolean {
  if (word === token) return true;
  if (token.length < 3 || word.length < 3) return false;
  if (word === `${token}s` || word === `${token}es`) return true;
  if (token === `${word}s` || token === `${word}es`) return true;
  if (token.endsWith("z") && word === `${token.slice(0, -1)}ces`) return true;
  if (word.endsWith("z") && token === `${word.slice(0, -1)}ces`) return true;
  return false;
}

function startsWithWords(
  words: string[],
  queryTokens: string[],
  matcher: (word: string, token: string) => boolean,
): boolean {
  if (words.length < queryTokens.length) return false;
  return queryTokens.every((token, index) => matcher(words[index], token));
}

function matchesAllTokens(
  words: string[],
  queryTokens: string[],
  matcher: (word: string, token: string) => boolean,
): boolean {
  return queryTokens.every((token) => words.some((word) => matcher(word, token)));
}

/**
 * Ranks how directly a product matches a text search query by name and brand
 * only (never pulling in unrelated products through category names), favoring
 * exact/word-boundary matches and fresh primary staples ahead of processed
 * derivatives and prefix-only hits.
 *
 * 0: exact full-name match (singular/plural)
 * 1: product name starts with query words and belongs to a fresh primary category
 * 2: product name starts with query words
 * 3: all query words match in product name (exact/plural)
 * 4: all query words match across product name + brand (exact/plural)
 * 5: product name starts with query tokens via ñ-preserving word-prefix match
 * 6: all query tokens match across name + brand via ñ-preserving word-prefix match
 * -1: no match
 */
export function getProductSearchRank(
  fields: SearchableProductFields,
  rawQuery: string,
): number {
  const queryTokens = tokenize(normalizeText(rawQuery));
  if (queryTokens.length === 0) return 0;

  const nameWords = tokenize(normalizeText(fields.name));
  const brandWords = fields.brand ? tokenize(normalizeText(fields.brand)) : [];
  const nameAndBrandWords =
    brandWords.length > 0 ? [...nameWords, ...brandWords] : nameWords;

  if (
    nameWords.length === queryTokens.length &&
    startsWithWords(nameWords, queryTokens, isExactOrPluralWord)
  ) {
    return 0;
  }

  if (startsWithWords(nameWords, queryTokens, isExactOrPluralWord)) {
    const isFreshPrimary =
      typeof fields.categorySlug === "string" &&
      FRESH_PRIMARY_CATEGORY_SLUGS.has(fields.categorySlug);
    return isFreshPrimary ? 1 : 2;
  }

  if (matchesAllTokens(nameWords, queryTokens, isExactOrPluralWord)) {
    return 3;
  }

  if (matchesAllTokens(nameAndBrandWords, queryTokens, isExactOrPluralWord)) {
    return 4;
  }

  const queryPrefixTokens = tokenize(normalizePreserveEnye(rawQuery));
  const namePrefixWords = tokenize(normalizePreserveEnye(fields.name));
  const brandPrefixWords = fields.brand
    ? tokenize(normalizePreserveEnye(fields.brand))
    : [];
  const nameAndBrandPrefixWords =
    brandPrefixWords.length > 0
      ? [...namePrefixWords, ...brandPrefixWords]
      : namePrefixWords;

  const isPrefixMatch = (word: string, token: string) =>
    word.startsWith(token);

  if (startsWithWords(namePrefixWords, queryPrefixTokens, isPrefixMatch)) {
    return 5;
  }

  if (
    matchesAllTokens(nameAndBrandPrefixWords, queryPrefixTokens, isPrefixMatch)
  ) {
    return 6;
  }

  return -1;
}
