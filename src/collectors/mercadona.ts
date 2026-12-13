import { normalizeMercadonaUnit, slugify } from "@/domain/units";
import type {
  CollectedCategory,
  CollectedProduct,
  SupermarketCollector,
} from "./types";

interface MercadonaRootCategory {
  id: number;
  name: string;
  categories?: Array<{ id: number; name: string }>;
}

interface MercadonaCategoriesResponse {
  results?: MercadonaRootCategory[];
}

interface MercadonaProductRaw {
  id: string;
  display_name: string;
  published?: boolean | null;
  packaging?: string | null;
  thumbnail?: string | null;
  share_url?: string | null;
  price_instructions?: {
    unit_size?: number | null;
    size_format?: string | null;
    unit_price?: string | null;
    previous_unit_price?: string | null;
    price_decreased?: boolean | null;
  };
}

interface MercadonaCategoryDetailResponse {
  id: number;
  name: string;
  categories?: Array<{
    id: number;
    name: string;
    products?: MercadonaProductRaw[];
  }>;
}

const KNOWN_MERCADONA_BRANDS = [
  "Hacendado",
  "Bosque Verde",
  "Deliplus",
  "Compy",
];

function extractKnownBrand(displayName: string): string | null {
  for (const brand of KNOWN_MERCADONA_BRANDS) {
    if (displayName.toLowerCase().includes(brand.toLowerCase())) {
      return brand;
    }
  }
  return null;
}

function parsePriceString(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const parsed = Number.parseFloat(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseMercadonaCategoriesResponse(
  payload: MercadonaCategoriesResponse,
): CollectedCategory[] {
  const result: CollectedCategory[] = [];
  // Reserve "otros" for the FoodTrack fallback category
  const seenSlugs = new Set<string>(["otros"]);

  const makeUniqueSlug = (name: string, id: number): string => {
    const base = slugify(name) || `cat-${id}`;
    if (!seenSlugs.has(base)) {
      seenSlugs.add(base);
      return base;
    }
    const withId = `${base}-${id}`;
    seenSlugs.add(withId);
    return withId;
  };

  for (const root of payload.results ?? []) {
    result.push({
      externalId: root.id,
      name: root.name.trim(),
      slug: makeUniqueSlug(root.name, root.id),
      parentExternalId: null,
    });

    for (const child of root.categories ?? []) {
      result.push({
        externalId: child.id,
        name: child.name.trim(),
        slug: makeUniqueSlug(child.name, child.id),
        parentExternalId: root.id,
      });
    }
  }

  return result;
}

export function parseMercadonaCategoryDetail(
  categoryExternalId: number,
  detail: MercadonaCategoryDetailResponse,
): CollectedProduct[] {
  const products: CollectedProduct[] = [];

  for (const sub of detail.categories ?? []) {
    for (const item of sub.products ?? []) {
      const pi = item.price_instructions;
      const currentPrice = parsePriceString(pi?.unit_price);
      if (currentPrice === null) {
        continue;
      }

      const previousPrice = parsePriceString(pi?.previous_unit_price);
      const isDiscounted =
        Boolean(pi?.price_decreased) &&
        previousPrice !== null &&
        previousPrice > currentPrice;

      const normalizedUnit = normalizeMercadonaUnit(
        pi?.unit_size,
        pi?.size_format,
      );

      const packagingParts = [
        item.packaging?.trim(),
        pi?.unit_size && pi?.size_format
          ? `${pi.unit_size} ${pi.size_format}`
          : null,
      ].filter(Boolean);

      products.push({
        supermarket: "mercadona",
        externalId: String(item.id),
        name: item.display_name.trim(),
        brand: extractKnownBrand(item.display_name),
        imageUrl: item.thumbnail ?? null,
        productUrl: item.share_url ?? null,
        packagingText: packagingParts.length > 0 ? packagingParts.join(" ") : null,
        unitQuantity: normalizedUnit?.unitQuantity ?? null,
        unitType: normalizedUnit?.unitType ?? null,
        providerCategoryExternalId: categoryExternalId,
        regularPrice: isDiscounted ? previousPrice : currentPrice,
        promoPrice: isDiscounted ? currentPrice : null,
        promoValidFrom: null,
        promoValidUntil: null,
        isAvailable: item.published !== false,
      });
    }
  }

  return products;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson<T>(url: string, maxRetries = 2): Promise<T> {
  let attempt = 0;

  while (true) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "FoodTrack/1.0 (personal price comparator)",
      },
    });

    if (response.ok) {
      return (await response.json()) as T;
    }

    if ((response.status === 429 || response.status === 403) && attempt < maxRetries) {
      attempt += 1;
      await sleep(attempt * 3000);
      continue;
    }

    throw new Error(`Mercadona API request failed (${response.status}): ${url}`);
  }
}

export class MercadonaCollector implements SupermarketCollector {
  readonly supermarket = "mercadona" as const;

  constructor(
    private readonly warehouse: string = process.env.MERCADONA_WAREHOUSE ?? "mad1",
    private readonly concurrency: number = 1,
    private readonly delayMs: number = 350,
  ) {}

  async collect() {
    const rootUrl = `https://tienda.mercadona.es/api/categories/?lang=es&wh=${encodeURIComponent(this.warehouse)}`;
    const rootPayload = await fetchJson<MercadonaCategoriesResponse>(rootUrl);
    const categories = parseMercadonaCategoriesResponse(rootPayload);

    const leafCategories = categories.filter((c) => c.parentExternalId !== null);
    const byExternalId = new Map<string, CollectedProduct>();

    for (let i = 0; i < leafCategories.length; i += this.concurrency) {
      if (i > 0 && this.delayMs > 0) {
        await sleep(this.delayMs);
      }

      const batch = leafCategories.slice(i, i + this.concurrency);
      const batchResults = await Promise.all(
        batch.map(async (cat) => {
          const detailUrl = `https://tienda.mercadona.es/api/categories/${cat.externalId}/?lang=es&wh=${encodeURIComponent(this.warehouse)}`;
          const detail = await fetchJson<MercadonaCategoryDetailResponse>(detailUrl);
          return parseMercadonaCategoryDetail(cat.externalId, detail);
        }),
      );

      for (const list of batchResults) {
        for (const product of list) {
          if (!byExternalId.has(product.externalId)) {
            byExternalId.set(product.externalId, product);
          }
        }
      }
    }

    return {
      categories,
      products: Array.from(byExternalId.values()),
    };
  }
}
