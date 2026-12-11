import { config } from "dotenv";
import { LidlCollector } from "@/collectors/lidl";
import { MercadonaCollector } from "@/collectors/mercadona";
import type { SupermarketCollector } from "@/collectors/types";
import { getDb } from "@/db";
import { syncSupermarket } from "./run-sync";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const args = process.argv.slice(2).map((a) => a.toLowerCase());
  const runAll = args.length === 0;

  // Always run Mercadona first so the canonical category tree exists before Lidl runs
  const collectors: SupermarketCollector[] = [];
  if (runAll || args.includes("mercadona")) {
    collectors.push(new MercadonaCollector());
  }
  if (runAll || args.includes("lidl")) {
    collectors.push(new LidlCollector());
  }

  if (collectors.length === 0) {
    console.error("Usage: pnpm sync [mercadona] [lidl]");
    process.exit(1);
  }

  const db = getDb();

  for (const collector of collectors) {
    console.log(`[sync] Starting ${collector.supermarket}...`);
    const summary = await syncSupermarket(db, collector);
    console.log(
      `[sync] Finished ${summary.supermarket}: processed=${summary.itemsProcessed}, created=${summary.itemsCreated}, updated=${summary.itemsUpdated}`,
    );
  }
}

main().catch((error) => {
  console.error("[sync] Fatal error:", error);
  process.exit(1);
});
