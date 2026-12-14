import { asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  categories,
  priceHistory,
  productPrices,
  products,
  shoppingListItems,
} from "@/db/schema";
import {
  parseCompareIdsParam,
  summarizePriceHistory,
  type PriceHistoryEntry,
} from "@/domain/comparison";
import { getEffectivePrice, getUnitPrice } from "@/domain/pricing";
import { requireApiAuth } from "@/lib/api-auth";

function toNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const { ids, error: parseError } = parseCompareIdsParam(
    searchParams.get("ids"),
  );
  if (parseError) {
    return NextResponse.json({ error: parseError }, { status: 400 });
  }

  try {
    const db = getDb();
    const parentCategories = alias(categories, "parent_categories");

    const [rows, historyRows] = await Promise.all([
      db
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
        .leftJoin(
          shoppingListItems,
          eq(shoppingListItems.productId, products.id),
        )
        .where(inArray(products.id, ids)),
      db
        .select({
          productId: priceHistory.productId,
          regularPrice: priceHistory.regularPrice,
          promoPrice: priceHistory.promoPrice,
          recordedAt: priceHistory.recordedAt,
        })
        .from(priceHistory)
        .where(inArray(priceHistory.productId, ids))
        .orderBy(asc(priceHistory.recordedAt)),
    ]);

    const historyByProduct = new Map<string, PriceHistoryEntry[]>();
    for (const entry of historyRows) {
      const list = historyByProduct.get(entry.productId) ?? [];
      list.push({
        regularPrice: toNumber(entry.regularPrice),
        promoPrice: toNumber(entry.promoPrice),
        recordedAt: entry.recordedAt,
      });
      historyByProduct.set(entry.productId, list);
    }

    const now = new Date();
    const byId = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      byId.set(row.id.toLowerCase(), row);
    }

    const missingIds: string[] = [];
    const items = [];

    for (const id of ids) {
      const row = byId.get(id);
      if (!row) {
        missingIds.push(id);
        continue;
      }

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

      const effectivePrice = effective?.price ?? null;
      const unitPrice =
        effectivePrice !== null
          ? getUnitPrice(effectivePrice, unitQuantity)
          : null;

      items.push({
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
        priceUpdatedAt: row.priceUpdatedAt,
        effectivePrice,
        isPromo: effective?.isPromo ?? false,
        isEstimated: effective?.isEstimated ?? false,
        unitPrice,
        inShoppingList: row.shoppingListItemId !== null,
        shoppingListItemId: row.shoppingListItemId,
        priceHistory: summarizePriceHistory(
          historyByProduct.get(row.id) ?? [],
          effectivePrice,
        ),
      });
    }

    return NextResponse.json({
      items,
      missingIds,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
