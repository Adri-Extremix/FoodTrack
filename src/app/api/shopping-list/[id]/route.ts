import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { products, shoppingListItems } from "@/db/schema";
import { requireApiAuth } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { id } = await context.params;
  let body: { checked?: unknown; notes?: unknown };
  try {
    body = (await request.json()) as { checked?: unknown; notes?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(shoppingListItems)
      .where(eq(shoppingListItems.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const nextChecked =
      typeof body.checked === "boolean" ? body.checked : existing.checked;
    const nextNotes =
      body.notes === undefined
        ? existing.notes
        : typeof body.notes === "string" && body.notes.trim().length > 0
          ? body.notes.trim()
          : null;

    const [updated] = await db
      .update(shoppingListItems)
      .set({
        checked: nextChecked,
        notes: nextNotes,
      })
      .where(eq(shoppingListItems.id, id))
      .returning();

    // Increment purchase stats only on false -> true transition (checked in store)
    if (!existing.checked && nextChecked) {
      await db
        .update(products)
        .set({
          purchaseCount: sql`${products.purchaseCount} + 1`,
          lastPurchasedAt: new Date(),
        })
        .where(eq(products.id, existing.productId));
    }

    return NextResponse.json({ item: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { id } = await context.params;

  try {
    const db = getDb();
    const deleted = await db
      .delete(shoppingListItems)
      .where(eq(shoppingListItems.id, id))
      .returning({ id: shoppingListItems.id });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
