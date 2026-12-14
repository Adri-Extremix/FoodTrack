import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  categories,
  productPrices,
  products,
  shoppingListItems,
} from "@/db/schema";
import { getEffectivePrice, getUnitPrice } from "@/domain/pricing";
import type { Supermarket } from "@/domain/types";
import { requireApiAuth } from "@/lib/api-auth";
import { getProductSearchRank } from "@/lib/search-rank";

const VALID_SUPERMARKETS = new Set<Supermarket>([
  "mercadona",
  "lidl",
  "dia",
  "ahorramas",
]);

function toNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);

    const query = searchParams.get("q")?.trim() ?? "";
    const supermarketParam = searchParams.get("supermarket")?.trim() ?? "";
    const categoryIdParam = searchParams.get("categoryId")?.trim() ?? "";
    const onlyPromos = searchParams.get("onlyPromos") === "true";
    const onlyFrequent = searchParams.get("onlyFrequent") === "true";
    const uncategorized = searchParams.get("uncategorized") === "true";
    const includeUnavailable =
      searchParams.get("includeUnavailable") === "true";
    const sort = searchParams.get("sort")?.trim() || "unit_price";
    const limitRaw = Number.parseInt(searchParams.get("limit") ?? "60", 10);
    const limit = Number.isFinite(limitRaw)
      ? Math.min(Math.max(limitRaw, 1), 150)
      : 60;
    const offsetRaw = Number.parseInt(searchParams.get("offset") ?? "0", 10);
    const offset = Number.isFinite(offsetRaw) ? Math.max(offsetRaw, 0) : 0;

    const parentCategories = alias(categories, "parent_categories");

    const rows = await db
      .select({
        id: products.id,
        supermarket: products.supermarket,
        externalId: products.externalId,
        name: products.name,
        brand: products.brand,
        imageUrl: products.imageUrl,
        productUrl: products.productUrl,
        packagingText: products.packagingText,
        unitQuantity: products.unitQuantity,
        unitType: products.unitType,
        categoryId: products.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        parentCategoryId: categories.parentId,
        parentCategoryName: parentCategories.name,
        categorySource: products.categorySource,
        purchaseCount: products.purchaseCount,
        lastPurchasedAt: products.lastPurchasedAt,
        isAvailable: products.isAvailable,
        lastSeenAt: products.lastSeenAt,
        regularPrice: productPrices.regularPrice,
        promoPrice: productPrices.promoPrice,
        promoValidFrom: productPrices.promoValidFrom,
        promoValidUntil: productPrices.promoValidUntil,
        isEstimated: productPrices.isEstimated,
        priceUpdatedAt: productPrices.updatedAt,
        shoppingListItemId: shoppingListItems.id,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(
        parentCategories,
        eq(categories.parentId, parentCategories.id),
      )
      .leftJoin(productPrices, eq(productPrices.productId, products.id))
      .leftJoin(shoppingListItems, eq(shoppingListItems.productId, products.id))
      .where(includeUnavailable ? undefined : eq(products.isAvailable, true));

    const now = new Date();
    const hasQuery = query.length > 0;

    const selectedSupermarket = VALID_SUPERMARKETS.has(
      supermarketParam as Supermarket,
    )
      ? (supermarketParam as Supermarket)
      : null;

    const selectedCategoryId = categoryIdParam
      ? Number.parseInt(categoryIdParam, 10)
      : null;

    const enriched = rows
      .map((row) => {
        const regularPrice = toNumber(row.regularPrice);
        const promoPrice = toNumber(row.promoPrice);
        const unitQuantity = toNumber(row.unitQuantity);

        const effective = getEffectivePrice(
          {
            regularPrice,
            promoPrice,
            promoValidFrom: row.promoValidFrom,
            promoValidUntil: row.promoValidUntil,
            isEstimated: row.isEstimated ?? false,
          },
          now,
        );

        const unitPrice =
          effective !== null
            ? getUnitPrice(effective.price, unitQuantity)
            : null;

        const searchRank = hasQuery
          ? getProductSearchRank(
              {
                name: row.name,
                brand: row.brand,
                categoryName: row.categoryName,
                categorySlug: row.categorySlug,
                parentCategoryName: row.parentCategoryName,
              },
              query,
            )
          : 0;

        return {
          id: row.id,
          supermarket: row.supermarket,
          externalId: row.externalId,
          name: row.name,
          brand: row.brand,
          imageUrl: row.imageUrl,
          productUrl: row.productUrl,
          packagingText: row.packagingText,
          unitQuantity,
          unitType: row.unitType,
          categoryId: row.categoryId,
          categoryName: row.categoryName,
          categorySlug: row.categorySlug,
          parentCategoryId: row.parentCategoryId,
          parentCategoryName: row.parentCategoryName,
          categorySource: row.categorySource,
          purchaseCount: row.purchaseCount,
          lastPurchasedAt: row.lastPurchasedAt,
          isAvailable: row.isAvailable,
          lastSeenAt: row.lastSeenAt,
          regularPrice,
          promoPrice,
          promoValidFrom: row.promoValidFrom,
          promoValidUntil: row.promoValidUntil,
          effectivePrice: effective?.price ?? null,
          isPromo: effective?.isPromo ?? false,
          isEstimated: effective?.isEstimated ?? false,
          unitPrice,
          inShoppingList: row.shoppingListItemId !== null,
          shoppingListItemId: row.shoppingListItemId,
          _searchRank: searchRank,
        };
      })
      .filter((item) => {
        if (item.effectivePrice === null) {
          return false;
        }
        if (selectedSupermarket && item.supermarket !== selectedSupermarket) {
          return false;
        }
        if (uncategorized && item.categorySlug !== "otros") {
          return false;
        }
        if (
          selectedCategoryId !== null &&
          Number.isFinite(selectedCategoryId) &&
          item.categoryId !== selectedCategoryId &&
          item.parentCategoryId !== selectedCategoryId
        ) {
          return false;
        }
        if (onlyPromos && !item.isPromo) {
          return false;
        }
        if (onlyFrequent && item.purchaseCount <= 0) {
          return false;
        }
        if (hasQuery && item._searchRank < 0) {
          return false;
        }
        return true;
      });

    enriched.sort((a, b) => {
      if (hasQuery && a._searchRank !== b._searchRank) {
        return a._searchRank - b._searchRank;
      }
      switch (sort) {
        case "price":
          return (a.effectivePrice ?? Infinity) - (b.effectivePrice ?? Infinity);
        case "frequent":
          return (
            b.purchaseCount - a.purchaseCount ||
            (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity)
          );
        case "recent": {
          const timeA = a.lastPurchasedAt
            ? new Date(a.lastPurchasedAt).getTime()
            : 0;
          const timeB = b.lastPurchasedAt
            ? new Date(b.lastPurchasedAt).getTime()
            : 0;
          return timeB - timeA || b.purchaseCount - a.purchaseCount;
        }
        case "name":
          return a.name.localeCompare(b.name, "es");
        case "unit_price":
        default: {
          const upA = a.unitPrice ?? Infinity;
          const upB = b.unitPrice ?? Infinity;
          if (upA !== upB) return upA - upB;
          return (a.effectivePrice ?? Infinity) - (b.effectivePrice ?? Infinity);
        }
      }
    });

    return NextResponse.json({
      total: enriched.length,
      items: enriched.slice(offset, offset + limit).map((item) => {
        const copy = { ...item };
        delete (copy as { _searchRank?: number })._searchRank;
        return copy;
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
