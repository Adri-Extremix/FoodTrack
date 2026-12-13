import { describe, expect, it, vi } from "vitest";
import type { SupermarketCollector } from "@/collectors/types";
import type { Database } from "@/db";
import { runSyncBatch } from "./run-sync";

function makeStubCollector(
  supermarket: SupermarketCollector["supermarket"],
): SupermarketCollector {
  return {
    supermarket,
    collect: async () => ({ products: [] }),
  };
}

describe("runSyncBatch", () => {
  it("continues syncing remaining supermarkets when one collector fails", async () => {
    const fakeDb = {} as Database;
    const mercadona = makeStubCollector("mercadona");
    const lidl = makeStubCollector("lidl");

    const runner = vi
      .fn()
      .mockRejectedValueOnce(new Error("Mercadona timeout"))
      .mockResolvedValueOnce({
        supermarket: "lidl",
        itemsProcessed: 12,
        itemsCreated: 5,
        itemsUpdated: 7,
      });

    const result = await runSyncBatch(fakeDb, [mercadona, lidl], {
      syncOne: runner,
    });

    expect(runner).toHaveBeenCalledTimes(2);
    expect(result.succeeded).toEqual([
      {
        supermarket: "lidl",
        itemsProcessed: 12,
        itemsCreated: 5,
        itemsUpdated: 7,
      },
    ]);
    expect(result.failed).toEqual([
      {
        supermarket: "mercadona",
        error: "Mercadona timeout",
      },
    ]);
  });

  it("returns all summaries with empty failed list when all collectors succeed", async () => {
    const fakeDb = {} as Database;
    const mercadona = makeStubCollector("mercadona");
    const lidl = makeStubCollector("lidl");

    const runner = vi
      .fn()
      .mockResolvedValueOnce({
        supermarket: "mercadona",
        itemsProcessed: 100,
        itemsCreated: 10,
        itemsUpdated: 90,
      })
      .mockResolvedValueOnce({
        supermarket: "lidl",
        itemsProcessed: 20,
        itemsCreated: 2,
        itemsUpdated: 18,
      });

    const result = await runSyncBatch(fakeDb, [mercadona, lidl], {
      syncOne: runner,
    });

    expect(result.failed).toEqual([]);
    expect(result.succeeded).toHaveLength(2);
    expect(result.succeeded.map((s) => s.supermarket)).toEqual([
      "mercadona",
      "lidl",
    ]);
  });
});
