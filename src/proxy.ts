import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { ACCESS_COOKIE, accessToken, mobilePin } from "@/lib/access";

// In phone & tablet mode every page, game file and BIOS file needs the PIN cookie.
// In normal PC-only mode (no MOBILE_PIN) this does nothing.
export function proxy(request: NextRequest) {
  const pin = mobilePin();
  if (!pin) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (pathname === "/unlock" || pathname.startsWith("/unlock/")) return NextResponse.next();
  if (request.cookies.get(ACCESS_COOKIE)?.value === accessToken(pin)) return NextResponse.next();

  if (request.method !== "GET" || pathname.startsWith("/rom/") || pathname.startsWith("/bios/")) {
    return new NextResponse("Enter the PIN first.", { status: 401 });
  }
  // Redirect to the address the device actually used (e.g. the PC's Wi-Fi IP).
  // request.url carries the server's own bind address, which a phone cannot reach.
  const host = request.headers.get("host");
  const unlock = new URL("/unlock", host ? `${request.nextUrl.protocol}//${host}` : request.url);
  unlock.searchParams.set("next", pathname + search);
  return NextResponse.redirect(unlock, 307);
}

export const config = {
  // Skip Next.js internals and the app icon / manifest (needed for "Add to Home Screen").
  matcher: ["/((?!_next/|favicon.ico|icon|apple-icon|manifest.webmanifest).*)"],
};
