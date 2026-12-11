import { and, eq, sql } from "drizzle-orm";
import type { CollectedCategory, SupermarketCollector } from "@/collectors/types";
import type { Database } from "@/db";
import {
  categories,
  priceHistory,
  productPrices,
  products,
  syncRuns,
} from "@/db/schema";
import { classifyProductByRules } from "@/domain/category-rules";
import type { CategorySource } from "@/domain/types";

export interface SyncSummary {
  supermarket: string;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
}

function toFixedPrice(value: number | null): string | null {
  return value === null ? null : value.toFixed(2);
}

function toFixedQuantity(value: number | null): string | null {
  return value === null ? null : value.toFixed(4);
}

async function ensureOtrosCategory(db: Database): Promise<number> {
  await db
    .insert(categories)
    .values({
      slug: "otros",
      name: "Otros",
      externalMercadonaId: null,
      parentId: null,
    })
    .onConflictDoNothing({ target: categories.slug });

  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, "otros"))
    .limit(1);

  if (!row) {
    throw new Error("Failed to resolve fallback 'otros' category");
  }

  return row.id;
}

async function syncMercadonaCategories(
  db: Database,
  collected: CollectedCategory[],
): Promise<void> {
  const roots = collected.filter((c) => c.parentExternalId === null);
  const children = collected.filter((c) => c.parentExternalId !== null);

  for (const root of roots) {
    await db
      .insert(categories)
      .values({
        slug: root.slug,
        name: root.name,
        externalMercadonaId: root.externalId,
        parentId: null,
      })
      .onConflictDoUpdate({
        target: categories.externalMercadonaId,
        set: {
          name: root.name,
          slug: root.slug,
        },
      });
  }

  const allRows = await db
    .select({
      id: categories.id,
      externalMercadonaId: categories.externalMercadonaId,
    })
    .from(categories);

  const externalToId = new Map<number, number>();
  for (const row of allRows) {
    if (row.externalMercadonaId !== null) {
      externalToId.set(row.externalMercadonaId, row.id);
    }
  }

  for (const child of children) {
    const parentId =
      child.parentExternalId !== null
        ? (externalToId.get(child.parentExternalId) ?? null)
        : null;

    await db
      .insert(categories)
      .values({
        slug: child.slug,
        name: child.name,
        externalMercadonaId: child.externalId,
        parentId,
      })
      .onConflictDoUpdate({
        target: categories.externalMercadonaId,
        set: {
          name: child.name,
          slug: child.slug,
          parentId,
        },
      });
  }
}

export async function syncSupermarket(
  db: Database,
  collector: SupermarketCollector,
): Promise<SyncSummary> {
  const [run] = await db
    .insert(syncRuns)
    .values({
      supermarket: collector.supermarket,
      status: "running",
    })
    .returning({ id: syncRuns.id });

  let itemsProcessed = 0;
  let itemsCreated = 0;
  let itemsUpdated = 0;

  try {
    const otrosCategoryId = await ensureOtrosCategory(db);
    const collected = await collector.collect();

    if (collected.categories && collected.categories.length > 0) {
      await syncMercadonaCategories(db, collected.categories);
    }

    const allCategories = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        externalMercadonaId: categories.externalMercadonaId,
      })
      .from(categories);

    const slugToId = new Map<string, number>();
    const externalToId = new Map<number, number>();
    for (const cat of allCategories) {
      slugToId.set(cat.slug, cat.id);
      if (cat.externalMercadonaId !== null) {
        externalToId.set(cat.externalMercadonaId, cat.id);
      }
    }
    const availableSlugs = new Set(slugToId.keys());

    const now = new Date();

    for (const item of collected.products) {
      itemsProcessed += 1;

      let resolvedCategoryId = otrosCategoryId;
      let resolvedCategorySource: CategorySource = "rules";

      if (
        item.providerCategoryExternalId !== null &&
        externalToId.has(item.providerCategoryExternalId)
      ) {
        resolvedCategoryId = externalToId.get(item.providerCategoryExternalId)!;
        resolvedCategorySource = "provider";
      } else {
        const matchedSlug = classifyProductByRules(
          { name: item.name, hint: item.providerCategoryHint },
          availableSlugs,
        );
        resolvedCategoryId = slugToId.get(matchedSlug) ?? otrosCategoryId;
        resolvedCategorySource = "rules";
      }

      const [existing] = await db
        .select({
          id: products.id,
          regularPrice: productPrices.regularPrice,
          promoPrice: productPrices.promoPrice,
        })
        .from(products)
        .leftJoin(productPrices, eq(productPrices.productId, products.id))
        .where(
          and(
            eq(products.supermarket, item.supermarket),
            eq(products.externalId, item.externalId),
          ),
        )
        .limit(1);

      // Upsert product while strictly preserving manual category assignments
      const [upserted] = await db
        .insert(products)
        .values({
          supermarket: item.supermarket,
          externalId: item.externalId,
          name: item.name,
          brand: item.brand,
          imageUrl: item.imageUrl,
          productUrl: item.productUrl,
          packagingText: item.packagingText,
          unitQuantity: toFixedQuantity(item.unitQuantity),
          unitType: item.unitType,
          categoryId: resolvedCategoryId,
          categorySource: resolvedCategorySource,
          lastSeenAt: now,
        })
        .onConflictDoUpdate({
          target: [products.supermarket, products.externalId],
          set: {
            name: item.name,
            brand: item.brand,
            imageUrl: item.imageUrl,
            productUrl: item.productUrl,
            packagingText: item.packagingText,
            unitQuantity: toFixedQuantity(item.unitQuantity),
            unitType: item.unitType,
            categoryId: sql`CASE WHEN ${products.categorySource} = 'manual' THEN ${products.categoryId} ELSE ${resolvedCategoryId} END`,
            categorySource: sql`CASE WHEN ${products.categorySource} = 'manual' THEN ${products.categorySource} ELSE ${resolvedCategorySource}::category_source END`,
            lastSeenAt: now,
          },
        })
        .returning({ id: products.id });

      const nextRegular = toFixedPrice(item.regularPrice);
      const nextPromo = toFixedPrice(item.promoPrice);

      const priceChanged =
        !existing ||
        existing.regularPrice !== nextRegular ||
        existing.promoPrice !== nextPromo;

      await db
        .insert(productPrices)
        .values({
          productId: upserted.id,
          regularPrice: nextRegular,
          promoPrice: nextPromo,
          promoValidFrom: item.promoValidFrom,
          promoValidUntil: item.promoValidUntil,
          isEstimated: false,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: productPrices.productId,
          set: {
            regularPrice: nextRegular,
            promoPrice: nextPromo,
            promoValidFrom: item.promoValidFrom,
            promoValidUntil: item.promoValidUntil,
            isEstimated: false,
            updatedAt: now,
          },
        });

      if (priceChanged) {
        await db.insert(priceHistory).values({
          productId: upserted.id,
          regularPrice: nextRegular,
          promoPrice: nextPromo,
          recordedAt: now,
        });
      }

      if (existing) {
        itemsUpdated += 1;
      } else {
        itemsCreated += 1;
      }
    }

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed,
        itemsCreated,
        itemsUpdated,
        finishedAt: new Date(),
      })
      .where(eq(syncRuns.id, run.id));

    return {
      supermarket: collector.supermarket,
      itemsProcessed,
      itemsCreated,
      itemsUpdated,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(syncRuns)
      .set({
        status: "failed",
        itemsProcessed,
        itemsCreated,
        itemsUpdated,
        errorMessage: message.slice(0, 1000),
        finishedAt: new Date(),
      })
      .where(eq(syncRuns.id, run.id));
    throw error;
  }
}
