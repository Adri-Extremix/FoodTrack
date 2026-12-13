import { and, asc, eq, inArray } from "drizzle-orm";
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

export async function GET() {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: shoppingListItems.id,
        productId: shoppingListItems.productId,
        checked: shoppingListItems.checked,
        notes: shoppingListItems.notes,
        addedAt: shoppingListItems.addedAt,
        supermarket: products.supermarket,
        name: products.name,
        brand: products.brand,
        imageUrl: products.imageUrl,
        packagingText: products.packagingText,
        unitQuantity: products.unitQuantity,
        unitType: products.unitType,
        categoryName: categories.name,
        regularPrice: productPrices.regularPrice,
        promoPrice: productPrices.promoPrice,
        promoValidFrom: productPrices.promoValidFrom,
        promoValidUntil: productPrices.promoValidUntil,
        isEstimated: productPrices.isEstimated,
      })
      .from(shoppingListItems)
      .innerJoin(products, eq(shoppingListItems.productId, products.id))
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(productPrices, eq(productPrices.productId, products.id))
      .orderBy(asc(shoppingListItems.checked), asc(shoppingListItems.addedAt));

    const now = new Date();
    const subtotals: Record<string, number> = {};

    const items = rows.map((row) => {
      const effective = getEffectivePrice(
        {
          regularPrice: toNumber(row.regularPrice),
          promoPrice: toNumber(row.promoPrice),
          promoValidFrom: row.promoValidFrom,
          promoValidUntil: row.promoValidUntil,
          isEstimated: row.isEstimated ?? false,
        },
        now,
      );

      const unitPrice =
        effective !== null
          ? getUnitPrice(effective.price, toNumber(row.unitQuantity))
          : null;

      if (effective !== null) {
        subtotals[row.supermarket] =
          Math.round(((subtotals[row.supermarket] ?? 0) + effective.price) * 100) /
          100;
      }

      return {
        id: row.id,
        productId: row.productId,
        checked: row.checked,
        notes: row.notes,
        addedAt: row.addedAt,
        supermarket: row.supermarket,
        name: row.name,
        brand: row.brand,
        imageUrl: row.imageUrl,
        packagingText: row.packagingText,
        unitType: row.unitType,
        categoryName: row.categoryName,
        effectivePrice: effective?.price ?? null,
        isPromo: effective?.isPromo ?? false,
        isEstimated: effective?.isEstimated ?? false,
        unitPrice,
      };
    });

    return NextResponse.json({ items, subtotals });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  let body: { productId?: unknown; notes?: unknown };
  try {
    body = (await request.json()) as { productId?: unknown; notes?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const productId = typeof body.productId === "string" ? body.productId.trim() : "";
  if (!productId) {
    return NextResponse.json({ error: "productId is required" }, { status: 400 });
  }

  const notes =
    typeof body.notes === "string" && body.notes.trim().length > 0
      ? body.notes.trim()
      : null;

  try {
    const db = getDb();
    await db
      .insert(shoppingListItems)
      .values({
        productId,
        checked: false,
        notes,
      })
      .onConflictDoNothing({ target: shoppingListItems.productId });

    const [item] = await db
      .select()
      .from(shoppingListItems)
      .where(eq(shoppingListItems.productId, productId))
      .limit(1);

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const checkedOnly = searchParams.get("checkedOnly") !== "false";
  const supermarketParam = searchParams.get("supermarket")?.trim() ?? "";
  const selectedSupermarket = VALID_SUPERMARKETS.has(
    supermarketParam as Supermarket,
  )
    ? (supermarketParam as Supermarket)
    : null;

  try {
    const db = getDb();
    const conditions = [];

    if (checkedOnly) {
      conditions.push(eq(shoppingListItems.checked, true));
    }

    if (selectedSupermarket) {
      const storeProducts = db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.supermarket, selectedSupermarket));
      conditions.push(inArray(shoppingListItems.productId, storeProducts));
    }

    if (conditions.length > 0) {
      await db.delete(shoppingListItems).where(and(...conditions));
    } else {
      await db.delete(shoppingListItems);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
