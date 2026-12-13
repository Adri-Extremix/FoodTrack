import { describe, expect, it } from "vitest";
import {
  getRegisteredSupermarkets,
  resolveCollectors,
  UnknownSupermarketError,
} from "./registry";

describe("collector registry", () => {
  it("lists all registered supermarkets", () => {
    expect(getRegisteredSupermarkets()).toEqual(["mercadona", "lidl"]);
  });

  it("returns all collectors with canonical category providers first when no args are passed", () => {
    const collectors = resolveCollectors([]);
    expect(collectors.map((c) => c.supermarket)).toEqual(["mercadona", "lidl"]);
    expect(collectors[0].providesCanonicalCategories).toBe(true);
  });

  it("orders canonical category providers first regardless of requested order and deduplicates", () => {
    const collectors = resolveCollectors(["LIDL", "mercadona", "lidl"]);
    expect(collectors.map((c) => c.supermarket)).toEqual(["mercadona", "lidl"]);
  });

  it("resolves a single requested supermarket", () => {
    const collectors = resolveCollectors(["lidl"]);
    expect(collectors.map((c) => c.supermarket)).toEqual(["lidl"]);
  });

  it("throws UnknownSupermarketError when an unknown supermarket is requested", () => {
    expect(() => resolveCollectors(["mercadona", "carrefour"])).toThrow(
      UnknownSupermarketError,
    );
  });
});
