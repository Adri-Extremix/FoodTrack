import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "./redirect";

describe("sanitizeNextPath", () => {
  it("allows safe internal relative paths", () => {
    expect(sanitizeNextPath("/lista")).toBe("/lista");
    expect(sanitizeNextPath("/gestion?tab=sync")).toBe("/gestion?tab=sync");
    expect(sanitizeNextPath("/")).toBe("/");
  });

  it("rejects external URLs, protocol-relative URLs, and backslash bypasses", () => {
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("/%5Cevil.com")).toBe("/");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
  });
});
