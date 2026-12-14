import { describe, expect, it } from "vitest";
import {
  CANONICAL_CATEGORIES,
  CANONICAL_LEAF_CATEGORIES,
  CANONICAL_ROOT_CATEGORIES,
  isCanonicalAssignableSlug,
} from "./taxonomy";

describe("canonical taxonomy", () => {
  it("has unique slugs and unique display names with no ambiguous duplicates", () => {
    const slugs = CANONICAL_CATEGORIES.map((c) => c.slug);
    const names = CANONICAL_CATEGORIES.map((c) => c.name.toLowerCase());

    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it("ensures every leaf references an existing root category and includes otros fallback", () => {
    const rootSlugs = new Set<string>(
      CANONICAL_ROOT_CATEGORIES.map((r) => r.slug),
    );
    expect(rootSlugs.has("otros")).toBe(true);

    for (const leaf of CANONICAL_LEAF_CATEGORIES) {
      expect(rootSlugs.has(leaf.parentSlug)).toBe(true);
    }

    expect(isCanonicalAssignableSlug("verdura")).toBe(true);
    expect(isCanonicalAssignableSlug("otros")).toBe(true);
    expect(isCanonicalAssignableSlug("fruta-y-verdura")).toBe(false);
    expect(isCanonicalAssignableSlug("tomate-y-otros-sabores")).toBe(false);
  });
});
