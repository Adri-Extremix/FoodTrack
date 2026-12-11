import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "foodtrack_session";
const SESSION_PAYLOAD = "foodtrack:household:v1";

export function getConfiguredPin(): string | null {
  const raw = process.env.APP_ACCESS_PIN?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function isPinRequired(): boolean {
  return getConfiguredPin() !== null;
}

function safeEqualString(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a, "utf8").digest();
  const digestB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}

export function verifyPin(candidate: string, configuredPin: string): boolean {
  if (!candidate || !configuredPin) {
    return false;
  }
  return safeEqualString(candidate.trim(), configuredPin.trim());
}

export function createSessionToken(configuredPin: string): string {
  return createHmac("sha256", configuredPin)
    .update(SESSION_PAYLOAD)
    .digest("hex");
}

export function verifySessionToken(
  token: string | undefined,
  configuredPin: string,
): boolean {
  if (!token || !configuredPin) {
    return false;
  }
  const expected = createSessionToken(configuredPin);
  return safeEqualString(token, expected);
}
