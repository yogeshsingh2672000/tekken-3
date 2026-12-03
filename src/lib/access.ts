import { createHash } from "node:crypto";

// Phone & tablet mode (scripts/mobile.mjs) opens the app to the home Wi-Fi.
// Every device then needs the 6-digit PIN once; it is remembered in a cookie.

export const ACCESS_COOKIE = "ps1_access";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** The PIN when running in phone & tablet mode, otherwise null (PC-only mode, no PIN needed). */
export function mobilePin(): string | null {
  const pin = process.env.MOBILE_PIN;
  return pin && /^\d{6}$/.test(pin) ? pin : null;
}

/** The addresses phones can use to reach this PC, e.g. http://192.168.1.20:3000. */
export function phoneUrls(): string[] {
  return (process.env.MOBILE_URLS ?? "").split(",").filter(Boolean);
}

/** Cookie value: a hash of the PIN, so the PIN itself is never stored in the browser. */
export function accessToken(pin: string): string {
  return createHash("sha256").update(`ps1-arcade:${pin}`).digest("hex");
}

/**
 * Only allow redirects to a path on this site. Parsing with URL blocks "//evil.com" and
 * "/\evil.com" tricks and percent-encodes characters such as spaces.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  const base = "http://ps1-arcade.invalid";
  try {
    const url = new URL(value, base);
    return url.origin === base ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}
