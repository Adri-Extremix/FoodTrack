import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { categories, products } from "@/db/schema";
import { requireApiAuth } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  const { id } = await context.params;
  let body: { categoryId?: unknown };
  try {
    body = (await request.json()) as { categoryId?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const categoryId =
    typeof body.categoryId === "number"
      ? body.categoryId
      : Number.parseInt(String(body.categoryId ?? ""), 10);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
  }

  try {
    const db = getDb();

    const [cat] = await db
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);

    if (!cat) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(products)
      .set({
        categoryId: cat.id,
        categorySource: "manual",
      })
      .where(eq(products.id, id))
      .returning({
        id: products.id,
        categoryId: products.categoryId,
        categorySource: products.categorySource,
      });

    if (!updated) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...updated,
      categoryName: cat.name,
      categorySlug: cat.slug,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
