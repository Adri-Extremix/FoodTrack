import { NextResponse } from "next/server";
import {
  createSessionToken,
  getConfiguredPin,
  SESSION_COOKIE_NAME,
  verifyPin,
} from "@/lib/auth";

export async function POST(request: Request) {
  const configuredPin = getConfiguredPin();
  if (!configuredPin) {
    return NextResponse.json({ ok: true, pinRequired: false });
  }

  let body: { pin?: unknown };
  try {
    body = (await request.json()) as { pin?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const candidate = typeof body.pin === "string" ? body.pin : "";
  if (!verifyPin(candidate, configuredPin)) {
    return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(configuredPin), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
