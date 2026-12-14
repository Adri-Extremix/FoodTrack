import { and, eq, inArray, lt, sql } from "drizzle-orm";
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
import {
  computeNextLidlTtlOnSeen,
  LIDL_INITIAL_TTL_DAYS,
  resolveUnseenLidlProduct,
} from "@/domain/lidl-availability";
import type { CategorySource } from "@/domain/types";

const BATCH_SIZE = 250;

export interface SyncSummary {
  supermarket: string;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
}

export interface SyncBatchFailure {
  supermarket: string;
  error: string;
}

export interface SyncBatchResult {
  succeeded: SyncSummary[];
  failed: SyncBatchFailure[];
}

export interface RunSyncBatchOptions {
  syncOne?: (
    db: Database,
    collector: SupermarketCollector,
  ) => Promise<SyncSummary>;
  onStart?: (collector: SupermarketCollector) => void;
  onSuccess?: (summary: SyncSummary) => void;
  onFailure?: (failure: SyncBatchFailure) => void;
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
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

async function syncProviderCategories(
  db: Database,
  collected: CollectedCategory[],
): Promise<void> {
  const roots = collected.filter((c) => c.parentExternalId === null);
  const children = collected.filter((c) => c.parentExternalId !== null);

  for (const batch of chunk(roots, BATCH_SIZE)) {
    await db
      .insert(categories)
      .values(
        batch.map((root) => ({
          slug: root.slug,
          name: root.name,
          externalMercadonaId: root.externalId,
          parentId: null,
        })),
      )
      .onConflictDoUpdate({
        target: categories.externalMercadonaId,
        set: {
          name: sql`excluded.name`,
          slug: sql`excluded.slug`,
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

  for (const batch of chunk(children, BATCH_SIZE)) {
    await db
      .insert(categories)
      .values(
        batch.map((child) => ({
          slug: child.slug,
          name: child.name,
          externalMercadonaId: child.externalId,
          parentId:
            child.parentExternalId !== null
              ? (externalToId.get(child.parentExternalId) ?? null)
              : null,
        })),
      )
      .onConflictDoUpdate({
        target: categories.externalMercadonaId,
        set: {
          name: sql`excluded.name`,
          slug: sql`excluded.slug`,
          parentId: sql`excluded.parent_id`,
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
      await syncProviderCategories(db, collected.categories);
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

    // Preload existing products and current prices for this supermarket in one query
    const existingRows = await db
      .select({
        id: products.id,
        externalId: products.externalId,
        isAvailable: products.isAvailable,
        lastSeenAt: products.lastSeenAt,
        ttlDays: products.ttlDays,
        purchaseCount: products.purchaseCount,
        regularPrice: productPrices.regularPrice,
        promoPrice: productPrices.promoPrice,
      })
      .from(products)
      .leftJoin(productPrices, eq(productPrices.productId, products.id))
      .where(eq(products.supermarket, collector.supermarket));

    const existingByExternalId = new Map<
      string,
      {
        id: string;
        isAvailable: boolean;
        lastSeenAt: Date;
        ttlDays: number;
        purchaseCount: number;
        regularPrice: string | null;
        promoPrice: string | null;
      }
    >();
    for (const row of existingRows) {
      existingByExternalId.set(row.externalId, {
        id: row.id,
        isAvailable: row.isAvailable,
        lastSeenAt: row.lastSeenAt,
        ttlDays: row.ttlDays,
        purchaseCount: row.purchaseCount,
        regularPrice: row.regularPrice,
        promoPrice: row.promoPrice,
      });
    }

    // Deduplicate by externalId so PostgreSQL ON CONFLICT DO UPDATE never hits the same row twice in a batch
    const dedupedProducts = Array.from(
      new Map(collected.products.map((item) => [item.externalId, item])).values(),
    );

    const now = new Date();

    for (const batch of chunk(dedupedProducts, BATCH_SIZE)) {
      const productValues = batch.map((item) => {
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

        const existing = existingByExternalId.get(item.externalId);
        const nextTtlDays =
          collector.supermarket === "lidl"
            ? computeNextLidlTtlOnSeen(existing, now)
            : (existing?.ttlDays ?? LIDL_INITIAL_TTL_DAYS);

        return {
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
          isAvailable: item.isAvailable ?? true,
          lastSeenAt: now,
          ttlDays: nextTtlDays,
        };
      });

      // Batch upsert products while strictly preserving manual category assignments
      const upsertedRows = await db
        .insert(products)
        .values(productValues)
        .onConflictDoUpdate({
          target: [products.supermarket, products.externalId],
          set: {
            name: sql`excluded.name`,
            brand: sql`excluded.brand`,
            imageUrl: sql`excluded.image_url`,
            productUrl: sql`excluded.product_url`,
            packagingText: sql`excluded.packaging_text`,
            unitQuantity: sql`excluded.unit_quantity`,
            unitType: sql`excluded.unit_type`,
            categoryId: sql`CASE WHEN ${products.categorySource} = 'manual' THEN ${products.categoryId} ELSE excluded.category_id END`,
            categorySource: sql`CASE WHEN ${products.categorySource} = 'manual' THEN ${products.categorySource} ELSE excluded.category_source END`,
            isAvailable: sql`excluded.is_available`,
            lastSeenAt: sql`excluded.last_seen_at`,
            ttlDays: sql`excluded.ttl_days`,
          },
        })
        .returning({ id: products.id, externalId: products.externalId });

      const idByExternalId = new Map<string, string>();
      for (const row of upsertedRows) {
        idByExternalId.set(row.externalId, row.id);
      }

      const priceValues: Array<{
        productId: string;
        regularPrice: string | null;
        promoPrice: string | null;
        promoValidFrom: Date | null;
        promoValidUntil: Date | null;
        isEstimated: boolean;
        updatedAt: Date;
      }> = [];

      const historyValues: Array<{
        productId: string;
        regularPrice: string | null;
        promoPrice: string | null;
        recordedAt: Date;
      }> = [];

      for (const item of batch) {
        const productId = idByExternalId.get(item.externalId);
        if (!productId) continue;

        const existing = existingByExternalId.get(item.externalId);
        const nextRegular = toFixedPrice(item.regularPrice);
        const nextPromo = toFixedPrice(item.promoPrice);

        const priceChanged =
          !existing ||
          existing.regularPrice !== nextRegular ||
          existing.promoPrice !== nextPromo;

        priceValues.push({
          productId,
          regularPrice: nextRegular,
          promoPrice: nextPromo,
          promoValidFrom: item.promoValidFrom,
          promoValidUntil: item.promoValidUntil,
          isEstimated: false,
          updatedAt: now,
        });

        if (priceChanged) {
          historyValues.push({
            productId,
            regularPrice: nextRegular,
            promoPrice: nextPromo,
            recordedAt: now,
          });
        }

        itemsProcessed += 1;
        if (existing) {
          itemsUpdated += 1;
        } else {
          itemsCreated += 1;
        }
      }

      if (priceValues.length > 0) {
        await db
          .insert(productPrices)
          .values(priceValues)
          .onConflictDoUpdate({
            target: productPrices.productId,
            set: {
              regularPrice: sql`excluded.regular_price`,
              promoPrice: sql`excluded.promo_price`,
              promoValidFrom: sql`excluded.promo_valid_from`,
              promoValidUntil: sql`excluded.promo_valid_until`,
              isEstimated: sql`excluded.is_estimated`,
              updatedAt: sql`excluded.updated_at`,
            },
          });
      }

      if (historyValues.length > 0) {
        await db.insert(priceHistory).values(historyValues);
      }
    }

    // Handle products from this supermarket that were not seen in this run
    if (dedupedProducts.length > 0) {
      if (collector.supermarket === "lidl") {
        const seenExternalIds = new Set(
          dedupedProducts.map((item) => item.externalId),
        );
        const estimatedProductIds: string[] = [];
        const expiredIdsByNextTtl = new Map<number, string[]>();

        for (const row of existingRows) {
          if (!row.isAvailable || seenExternalIds.has(row.externalId)) {
            continue;
          }

          const resolution = resolveUnseenLidlProduct(row, now);
          if (resolution.keepAvailable) {
            estimatedProductIds.push(row.id);
          } else {
            const bucket = expiredIdsByNextTtl.get(resolution.nextTtlDays) ?? [];
            bucket.push(row.id);
            expiredIdsByNextTtl.set(resolution.nextTtlDays, bucket);
          }
        }

        const allUnseenIds = [
          ...estimatedProductIds,
          ...Array.from(expiredIdsByNextTtl.values()).flat(),
        ];

        for (const batch of chunk(allUnseenIds, BATCH_SIZE)) {
          await db
            .update(productPrices)
            .set({ isEstimated: true })
            .where(inArray(productPrices.productId, batch));
        }

        for (const [nextTtlDays, ids] of expiredIdsByNextTtl) {
          for (const batch of chunk(ids, BATCH_SIZE)) {
            await db
              .update(products)
              .set({ isAvailable: false, ttlDays: nextTtlDays })
              .where(inArray(products.id, batch));
          }
        }
      } else {
        await db
          .update(products)
          .set({ isAvailable: false })
          .where(
            and(
              eq(products.supermarket, collector.supermarket),
              eq(products.isAvailable, true),
              lt(products.lastSeenAt, now),
            ),
          );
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

export async function runSyncBatch(
  db: Database,
  collectors: readonly SupermarketCollector[],
  options: RunSyncBatchOptions = {},
): Promise<SyncBatchResult> {
  const syncOne = options.syncOne ?? syncSupermarket;
  const succeeded: SyncSummary[] = [];
  const failed: SyncBatchFailure[] = [];

  for (const collector of collectors) {
    options.onStart?.(collector);
    try {
      const summary = await syncOne(db, collector);
      succeeded.push(summary);
      options.onSuccess?.(summary);
    } catch (error) {
      const failure: SyncBatchFailure = {
        supermarket: collector.supermarket,
        error: error instanceof Error ? error.message : String(error),
      };
      failed.push(failure);
      options.onFailure?.(failure);
    }
  }

  return { succeeded, failed };
}
