import { desc, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { products, syncRuns } from "@/db/schema";
import { requireApiAuth } from "@/lib/api-auth";

export async function GET() {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    const db = getDb();

    const [runs, counts] = await Promise.all([
      db.select().from(syncRuns).orderBy(desc(syncRuns.startedAt)).limit(20),
      db
        .select({
          supermarket: products.supermarket,
          total: sql<number>`count(*)::int`,
        })
        .from(products)
        .groupBy(products.supermarket),
    ]);

    return NextResponse.json({ runs, counts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
