import { and, asc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { categories, productPrices, products } from "@/db/schema";
import type { Supermarket } from "@/domain/types";
import { requireApiAuth } from "@/lib/api-auth";

const VALID_SUPERMARKETS = new Set<Supermarket>([
  "mercadona",
  "lidl",
  "dia",
  "ahorramas",
]);

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const supermarketParam = searchParams.get("supermarket")?.trim() ?? "";
    const onlyPromos = searchParams.get("onlyPromos") === "true";

    const selectedSupermarket = VALID_SUPERMARKETS.has(
      supermarketParam as Supermarket,
    )
      ? (supermarketParam as Supermarket)
      : null;

    const productJoinConditions = [
      eq(products.categoryId, categories.id),
      eq(products.isAvailable, true),
    ];
    if (selectedSupermarket) {
      productJoinConditions.push(eq(products.supermarket, selectedSupermarket));
    }

    if (onlyPromos) {
      const now = new Date();
      const activePromoJoin = and(
        eq(productPrices.productId, products.id),
        isNotNull(productPrices.promoPrice),
        or(
          isNull(productPrices.promoValidFrom),
          lte(productPrices.promoValidFrom, now),
        ),
        or(
          isNull(productPrices.promoValidUntil),
          gte(productPrices.promoValidUntil, now),
        ),
      );

      const rows = await db
        .select({
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          parentId: categories.parentId,
          productCount: sql<number>`count(${productPrices.productId})::int`,
          purchaseCount: sql<number>`coalesce(sum(case when ${productPrices.productId} is not null then ${products.purchaseCount} else 0 end), 0)::int`,
        })
        .from(categories)
        .leftJoin(products, and(...productJoinConditions))
        .leftJoin(productPrices, activePromoJoin)
        .groupBy(categories.id)
        .orderBy(asc(categories.name));

      return NextResponse.json({ items: rows });
    }

    const rows = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        parentId: categories.parentId,
        productCount: sql<number>`count(${products.id})::int`,
        purchaseCount: sql<number>`coalesce(sum(${products.purchaseCount}), 0)::int`,
      })
      .from(categories)
      .leftJoin(products, and(...productJoinConditions))
      .groupBy(categories.id)
      .orderBy(asc(categories.name));

    return NextResponse.json({ items: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
