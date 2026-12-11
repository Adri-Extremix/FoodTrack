import { parsePackaging } from "@/domain/units";
import type { CollectedProduct, SupermarketCollector } from "./types";

interface LidlGridItemRaw {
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

const DEFAULT_LIDL_OFFERS_URL =
  "https://www.lidl.es/c/store/ofertas-semanales/a10089449";

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll("&quot;", '"')
    .replaceAll("&#34;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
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

export function parseLidlOffersHtml(html: string): CollectedProduct[] {
  const pattern = /data-grid-data="([^"]+)"/g;
  const byExternalId = new Map<string, CollectedProduct>();

  for (const match of html.matchAll(pattern)) {
    let item: LidlGridItemRaw;
    try {
      item = JSON.parse(decodeHtmlEntities(match[1])) as LidlGridItemRaw;
    } catch {
      continue;
    }

    // Skip Lidl-Plus-only items that have no general price.price
    const currentPrice = item.price?.price;
    if (
      typeof currentPrice !== "number" ||
      !Number.isFinite(currentPrice) ||
      currentPrice <= 0
    ) {
      continue;
    }

    const externalId = String(item.productId ?? item.erpNumber ?? "").trim();
    const name = (item.fullTitle ?? item.title ?? "").trim();
    if (!externalId || !name) {
      continue;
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

    byExternalId.set(externalId, {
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
    });
  }

  return Array.from(byExternalId.values());
}

export class LidlCollector implements SupermarketCollector {
  readonly supermarket = "lidl" as const;

  constructor(
    private readonly offersUrl: string = process.env.LIDL_OFFERS_URL ??
      DEFAULT_LIDL_OFFERS_URL,
  ) {}

  async collect() {
    const response = await fetch(this.offersUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      },
    });

    if (!response.ok) {
      throw new Error(
        `Lidl offers page request failed (${response.status}): ${this.offersUrl}`,
      );
    }

    const html = await response.text();
    return {
      products: parseLidlOffersHtml(html),
    };
  }
}
