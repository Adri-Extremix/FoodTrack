import { describe, expect, it } from "vitest";
import { getZoomImageUrl, prefetchZoomImage } from "./product-image";

describe("getZoomImageUrl", () => {
  it("upgrades Mercadona imgix thumbnails to 800x800", () => {
    const thumb =
      "https://prod-mercadona.imgix.net/images/9afc4558dfdad0a9ca1f0c7a680e8655.jpg?fit=crop&h=300&w=300";
    expect(getZoomImageUrl(thumb)).toBe(
      "https://prod-mercadona.imgix.net/images/9afc4558dfdad0a9ca1f0c7a680e8655.jpg?fit=crop&h=800&w=800",
    );
  });

  it("adds fit=crop when upgrading a Mercadona imgix URL without params", () => {
    const raw =
      "https://prod-mercadona.imgix.net/images/9afc4558dfdad0a9ca1f0c7a680e8655.jpg";
    expect(getZoomImageUrl(raw, 900)).toBe(
      "https://prod-mercadona.imgix.net/images/9afc4558dfdad0a9ca1f0c7a680e8655.jpg?fit=crop&h=900&w=900",
    );
  });

  it("leaves Lidl and other external URLs untouched", () => {
    const lidl =
      "https://www.lidl.es/assets/gcpc74f31318c22488282bdfb4916dd7cc3.png";
    expect(getZoomImageUrl(lidl)).toBe(lidl);
  });

  it("returns invalid URLs safely unchanged", () => {
    expect(getZoomImageUrl("not-a-valid-url")).toBe("not-a-valid-url");
  });

  it("no-ops safely when prefetchZoomImage runs without a browser window", () => {
    expect(() =>
      prefetchZoomImage(
        "https://prod-mercadona.imgix.net/images/9afc4558dfdad0a9ca1f0c7a680e8655.jpg?fit=crop&h=300&w=300",
      ),
    ).not.toThrow();
  });
});
