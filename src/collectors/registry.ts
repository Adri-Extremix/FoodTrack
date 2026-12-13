import type { Supermarket } from "@/domain/types";
import { LidlCollector } from "./lidl";
import { MercadonaCollector } from "./mercadona";
import type { SupermarketCollector } from "./types";

export type CollectorFactory = () => SupermarketCollector;

export class UnknownSupermarketError extends Error {
  constructor(
    readonly unknown: string[],
    readonly available: Supermarket[],
  ) {
    super(
      `Unknown supermarket(s): ${unknown.join(", ")}. Available: ${available.join(", ")}`,
    );
    this.name = "UnknownSupermarketError";
  }
}

const COLLECTOR_FACTORIES = new Map<Supermarket, CollectorFactory>([
  ["mercadona", () => new MercadonaCollector()],
  ["lidl", () => new LidlCollector()],
]);

export function getRegisteredSupermarkets(): Supermarket[] {
  return Array.from(COLLECTOR_FACTORIES.keys());
}

export function resolveCollectors(
  requested: readonly string[] = [],
): SupermarketCollector[] {
  const normalized = requested
    .map((arg) => arg.trim().toLowerCase())
    .filter(Boolean);

  const selectedKeys: Supermarket[] = [];
  if (normalized.length === 0) {
    selectedKeys.push(...getRegisteredSupermarkets());
  } else {
    const seen = new Set<string>();
    const unknown: string[] = [];

    for (const key of normalized) {
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);

      if (COLLECTOR_FACTORIES.has(key as Supermarket)) {
        selectedKeys.push(key as Supermarket);
      } else {
        unknown.push(key);
      }
    }

    if (unknown.length > 0) {
      throw new UnknownSupermarketError(unknown, getRegisteredSupermarkets());
    }
  }

  const collectors = selectedKeys.map((key) => COLLECTOR_FACTORIES.get(key)!());

  // Always run canonical category providers first so the category tree exists before rule-based collectors run
  return collectors.sort(
    (a, b) =>
      Number(Boolean(b.providesCanonicalCategories)) -
      Number(Boolean(a.providesCanonicalCategories)),
  );
}
