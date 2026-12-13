import { parsePackaging } from "@/domain/units";
import type { CollectedProduct, SupermarketCollector } from "./types";

export interface LidlGridItemRaw {
  productId?: number | string;
  erpNumber?: string;
  fullTitle?: string;
  title?: string;
  brand?: { name?: string } | string | null;
  image?: string | null;
  canonicalPath?: string | null;
  canonicalUrl?: string | null;
  category?: string | null;
  keyfacts?: {
    wonCategoryPrimary?: string | null;
  } | null;
  price?: {
    price?: number | null;
    oldPrice?: number | null;
    packaging?: { text?: string | null } | null;
  } | null;
  storeStartDate?: number | null;
  storeEndDate?: number | null;
  stockAvailability?: {
    badgeInfoV2?: Array<{
      validFrom?: number | null;
      validUntil?: number | null;
    }>;
  } | null;
}

interface LidlSearchResponse {
  numFound?: number;
  items?: Array<{
    gridbox?: {
      data?: LidlGridItemRaw | null;
    } | null;
  }>;
}

const DEFAULT_LIDL_SEARCH_URL =
  "https://www.lidl.es/q/api/search?assortment=ES&locale=es_ES&version=v2.0.0&store=1";
const DEFAULT_PAGE_SIZE = 60;
const MAX_OFFSET = 5000;
const FOOD_CATEGORIES = new Set(["food", "f+v", "bakeoff"]);
const NON_FOOD_CATEGORIES = new Set(["nonfood", "p+f"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function unixSecondsToDate(seconds: number | null | undefined): Date | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return new Date(seconds * 1000);
}

function extractBrand(brand: LidlGridItemRaw["brand"]): string | null {
  if (!brand) {
    return null;
  }
  if (typeof brand === "string") {
    return brand.trim() || null;
  }
  return brand.name?.trim() || null;
}

function resolveProductUrl(item: LidlGridItemRaw): string | null {
  const rawPath = item.canonicalPath ?? item.canonicalUrl;
  if (!rawPath) {
    return null;
  }
  if (rawPath.startsWith("http://") || rawPath.startsWith("https://")) {
    return rawPath;
  }
  return `https://www.lidl.es${rawPath.startsWith("/") ? "" : "/"}${rawPath}`;
}

function isLidlFoodItem(item: LidlGridItemRaw): boolean {
  const category = item.category?.trim().toLowerCase() ?? "";
  if (NON_FOOD_CATEGORIES.has(category)) {
    return false;
  }
  if (FOOD_CATEGORIES.has(category)) {
    return true;
  }

  const wonCategory = item.keyfacts?.wonCategoryPrimary?.toLowerCase() ?? "";
  return (
    wonCategory.includes("comida") && !wonCategory.includes("flores y plantas")
  );
}

function mapLidlGridItem(item: LidlGridItemRaw): CollectedProduct | null {
  if (!isLidlFoodItem(item)) {
    return null;
  }

  // Skip Lidl-Plus-only items that have no general price.price
  const currentPrice = item.price?.price;
  if (
    typeof currentPrice !== "number" ||
    !Number.isFinite(currentPrice) ||
    currentPrice <= 0
  ) {
    return null;
  }

  const externalId = String(item.productId ?? item.erpNumber ?? "").trim();
  const name = (item.fullTitle ?? item.title ?? "").trim();
  if (!externalId || !name) {
    return null;
  }

  const oldPrice = item.price?.oldPrice;
  const hasDiscount =
    typeof oldPrice === "number" &&
    Number.isFinite(oldPrice) &&
    oldPrice > currentPrice;

  const badgeDates = item.stockAvailability?.badgeInfoV2?.[0];
  const promoValidFrom = hasDiscount
    ? unixSecondsToDate(item.storeStartDate ?? badgeDates?.validFrom)
    : null;
  const promoValidUntil = hasDiscount
    ? unixSecondsToDate(item.storeEndDate ?? badgeDates?.validUntil)
    : null;

  const packagingText = item.price?.packaging?.text?.trim() || null;
  const normalizedUnit =
    parsePackaging(packagingText) ?? parsePackaging(name);

  return {
    supermarket: "lidl",
    externalId,
    name,
    brand: extractBrand(item.brand),
    imageUrl: item.image ?? null,
    productUrl: resolveProductUrl(item),
    packagingText,
    unitQuantity: normalizedUnit?.unitQuantity ?? null,
    unitType: normalizedUnit?.unitType ?? null,
    providerCategoryExternalId: null,
    providerCategoryHint:
      item.keyfacts?.wonCategoryPrimary ?? item.category ?? null,
    regularPrice: hasDiscount ? oldPrice : currentPrice,
    promoPrice: hasDiscount ? currentPrice : null,
    promoValidFrom,
    promoValidUntil,
  };
}

export function parseLidlSearchItems(
  items: LidlGridItemRaw[],
): CollectedProduct[] {
  const byExternalId = new Map<string, CollectedProduct>();

  for (const item of items) {
    const product = mapLidlGridItem(item);
    if (product) {
      byExternalId.set(product.externalId, product);
    }
  }

  return Array.from(byExternalId.values());
}

export class LidlCollector implements SupermarketCollector {
  readonly supermarket = "lidl" as const;

  constructor(
    private readonly searchBaseUrl: string = process.env.LIDL_SEARCH_URL ??
      DEFAULT_LIDL_SEARCH_URL,
    private readonly pageSize: number = DEFAULT_PAGE_SIZE,
    private readonly delayMs: number = 250,
    private readonly maxRetries: number = 2,
  ) {}

  private buildPageUrl(offset: number): string {
    const url = new URL(this.searchBaseUrl);
    url.searchParams.set("fetchsize", String(this.pageSize));
    url.searchParams.set("offset", String(offset));
    return url.toString();
  }

  private async fetchSearchPage(offset: number): Promise<LidlSearchResponse> {
    const url = this.buildPageUrl(offset);
    let attempt = 0;

    while (true) {
      const response = await fetch(url, {
        headers: {
          "Accept-Language": "es-ES,es;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        },
      });

      if (response.ok) {
        return (await response.json()) as LidlSearchResponse;
      }

      const isTransientBlock =
        response.status === 401 ||
        response.status === 403 ||
        response.status === 429;
      if (isTransientBlock && attempt < this.maxRetries) {
        attempt += 1;
        if (this.delayMs > 0) {
          await sleep(attempt * 3000);
        }
        continue;
      }

      throw new Error(
        `Lidl search API request failed (${response.status}): ${url}`,
      );
    }
  }

  async collect() {
    const rawItems: LidlGridItemRaw[] = [];
    let offset = 0;
    let numFound = Number.POSITIVE_INFINITY;

    while (offset < numFound && offset < MAX_OFFSET) {
      if (offset > 0 && this.delayMs > 0) {
        await sleep(this.delayMs);
      }

      const page = await this.fetchSearchPage(offset);
      numFound = typeof page.numFound === "number" ? page.numFound : 0;

      const batch = (page.items ?? [])
        .map((entry) => entry.gridbox?.data)
        .filter((data): data is LidlGridItemRaw => Boolean(data));

      if (batch.length === 0) {
        break;
      }

      rawItems.push(...batch);
      offset += batch.length;
    }

    const products = parseLidlSearchItems(rawItems);

    if (products.length === 0) {
      throw new Error(
        `Lidl search API returned 0 food products (endpoint or response structure may have changed): ${this.searchBaseUrl}`,
      );
    }

    return {
      products,
    };
  }
}
