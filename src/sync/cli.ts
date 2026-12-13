import { config } from "dotenv";
import {
  getRegisteredSupermarkets,
  resolveCollectors,
  UnknownSupermarketError,
} from "@/collectors/registry";
import { getDb } from "@/db";
import { runSyncBatch } from "./run-sync";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  let collectors;
  try {
    collectors = resolveCollectors(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UnknownSupermarketError) {
      console.error(`[sync] ${error.message}`);
      console.error(
        `Usage: pnpm sync ${getRegisteredSupermarkets()
          .map((s) => `[${s}]`)
          .join(" ")}`,
      );
      process.exit(1);
    }
    throw error;
  }

  const db = getDb();

  const { failed } = await runSyncBatch(db, collectors, {
    onStart: (collector) => {
      console.log(`[sync] Starting ${collector.supermarket}...`);
    },
    onSuccess: (summary) => {
      console.log(
        `[sync] Finished ${summary.supermarket}: processed=${summary.itemsProcessed}, created=${summary.itemsCreated}, updated=${summary.itemsUpdated}`,
      );
    },
    onFailure: (failure) => {
      console.error(`[sync] Failed ${failure.supermarket}: ${failure.error}`);
    },
  });

  if (failed.length > 0) {
    console.error(
      `[sync] Completed with ${failed.length} failure(s): ${failed.map((f) => f.supermarket).join(", ")}`,
    );
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("[sync] Fatal error:", error);
  process.exit(1);
});
