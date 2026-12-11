import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  verifyPin,
  verifySessionToken,
} from "./auth";

describe("PIN authentication helpers", () => {
  it("verifies matching PINs and rejects wrong PINs", () => {
    expect(verifyPin("1234", "1234")).toBe(true);
    expect(verifyPin("1235", "1234")).toBe(false);
    expect(verifyPin("123", "1234")).toBe(false);
    expect(verifyPin("", "1234")).toBe(false);
  });

  it("creates and validates signed session tokens without exposing the raw PIN", () => {
    const token = createSessionToken("9876");
    expect(token).not.toContain("9876");
    expect(verifySessionToken(token, "9876")).toBe(true);
    expect(verifySessionToken(token, "0000")).toBe(false);
    expect(verifySessionToken("tampered-token", "9876")).toBe(false);
    expect(verifySessionToken(undefined, "9876")).toBe(false);
  });
});
