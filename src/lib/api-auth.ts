import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getConfiguredPin,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "./auth";

export async function requireApiAuth(): Promise<NextResponse | null> {
  const configuredPin = getConfiguredPin();
  if (!configuredPin) {
    return null;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!verifySessionToken(token, configuredPin)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
