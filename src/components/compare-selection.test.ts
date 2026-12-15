import { describe, expect, it } from "vitest";
import {
  parseStoredCompareSelection,
  toggleCompareItem,
  type CompareSelectionItem,
} from "./compare-selection";

function makeItem(id: string): CompareSelectionItem {
  return {
    id,
    name: `Producto ${id}`,
    supermarket: "mercadona",
    imageUrl: null,
    effectivePrice: 1.99,
    unitPrice: 3.98,
    unitType: "kg",
    packagingText: "500 g",
  };
}

describe("toggleCompareItem", () => {
  it("adds an item when below the maximum limit", () => {
    const result = toggleCompareItem([], makeItem("1"));
    expect(result.status).toBe("added");
    expect(result.next).toHaveLength(1);
    expect(result.next[0].id).toBe("1");
  });

  it("removes an item when already selected", () => {
    const initial = [makeItem("1"), makeItem("2")];
    const result = toggleCompareItem(initial, makeItem("1"));
    expect(result.status).toBe("removed");
    expect(result.next.map((item) => item.id)).toEqual(["2"]);
  });

  it("returns status full without modifying selection when already at max", () => {
    const initial = [makeItem("1"), makeItem("2"), makeItem("3"), makeItem("4")];
    const result = toggleCompareItem(initial, makeItem("5"));
    expect(result.status).toBe("full");
    expect(result.next).toBe(initial);
  });
});

describe("parseStoredCompareSelection", () => {
  it("parses valid stored items and enforces max length and deduplication", () => {
    const raw = JSON.stringify([
      makeItem("1"),
      makeItem("1"),
      makeItem("2"),
      { invalid: true },
      makeItem("3"),
      makeItem("4"),
      makeItem("5"),
    ]);

    const parsed = parseStoredCompareSelection(raw);
    expect(parsed.map((item) => item.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("returns empty array for corrupt JSON", () => {
    expect(parseStoredCompareSelection("{broken")).toEqual([]);
    expect(parseStoredCompareSelection(null)).toEqual([]);
  });
});
