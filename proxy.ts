import { NextResponse, type NextRequest } from "next/server";

// Keep in sync with TOKEN_COOKIE in lib/server-config.ts (proxy must not import server modules).
const TOKEN_COOKIE = "mr_admin_token";

// Public pages anyone can open without logging in (linked from Google Play and the mobile app)
const PUBLIC_PATHS = new Set(["/privacy", "/account-deletion"]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname.replace(/\/$/, ""))) return NextResponse.next();
  const authed = Boolean(request.cookies.get(TOKEN_COOKIE)?.value);
  const isLogin = pathname === "/login";

  if (!authed && !isLogin) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (authed && isLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico|webp)$).*)"],
};
