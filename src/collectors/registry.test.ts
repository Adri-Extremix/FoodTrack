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

  it("returns all collectors in registered order when no args are passed", () => {
    const collectors = resolveCollectors([]);
    expect(collectors.map((c) => c.supermarket)).toEqual(["mercadona", "lidl"]);
  });

  it("preserves requested order and deduplicates", () => {
    const collectors = resolveCollectors(["LIDL", "mercadona", "lidl"]);
    expect(collectors.map((c) => c.supermarket)).toEqual(["lidl", "mercadona"]);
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
