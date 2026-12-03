import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, accessToken, mobilePin, safeNext } from "@/lib/access";

// Brute-force brake: after 10 wrong PINs within 10 minutes, refuse until the window passes.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 10;
const failures: number[] = [];

function isLocked(now: number): boolean {
  while (failures.length > 0 && now - failures[0] > WINDOW_MS) failures.shift();
  return failures.length >= MAX_FAILURES;
}

function redirect(location: string, cookie?: string): Response {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  if (cookie) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

function verify(pinInput: unknown, nextInput: unknown): Response {
  const next = safeNext(nextInput);
  const pin = mobilePin();
  if (!pin) return redirect(next); // PC-only mode: nothing to unlock

  const now = Date.now();
  if (isLocked(now)) return redirect(`/unlock?error=locked&next=${encodeURIComponent(next)}`);
  if (typeof pinInput !== "string" || pinInput.trim() !== pin) {
    failures.push(now);
    return redirect(`/unlock?error=wrong&next=${encodeURIComponent(next)}`);
  }
  const cookie = `${ACCESS_COOKIE}=${accessToken(pin)}; Path=/; Max-Age=${ACCESS_MAX_AGE}; HttpOnly; SameSite=Lax`;
  return redirect(next, cookie);
}

// GET: the QR code link (…/unlock/verify?pin=123456)
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  return verify(q.get("pin"), q.get("next"));
}

// POST: the PIN form on /unlock
export async function POST(request: NextRequest) {
  const form = await request.formData();
  return verify(form.get("pin"), form.get("next"));
}
