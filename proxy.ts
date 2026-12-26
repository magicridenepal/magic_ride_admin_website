import { NextResponse, type NextRequest } from "next/server";

// Keep in sync with TOKEN_COOKIE in lib/server-config.ts (proxy must not import server modules).
const TOKEN_COOKIE = "mr_admin_token";

// Public pages anyone can open without logging in (linked from Google Play and the mobile app)
const PUBLIC_PATHS = new Set(["/privacy", "/account-deletion"]);

/**
 * Absolute URL on the address the visitor actually used. On Railway (and any host behind a proxy)
 * the app runs on an internal address, so `request.url` alone can point at it; the public domain
 * arrives in x-forwarded-host / x-forwarded-proto. Same problem Auth.js solves with `trustHost`.
 */
function publicUrl(request: NextRequest, path: string): URL {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || request.nextUrl.protocol.replace(":", "");
  return new URL(path, host ? `${proto}://${host}` : request.url);
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname.replace(/\/$/, ""))) return NextResponse.next();
  const authed = Boolean(request.cookies.get(TOKEN_COOKIE)?.value);
  const isLogin = pathname === "/login";

  if (!authed && !isLogin) {
    const url = publicUrl(request, "/login");
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (authed && isLogin) {
    return NextResponse.redirect(publicUrl(request, "/"));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico|webp)$).*)"],
};
