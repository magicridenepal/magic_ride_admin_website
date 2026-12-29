import { NextResponse, type NextRequest } from "next/server";
import { API_BASE_URL, API_PREFIX, TOKEN_COOKIE, TOKEN_COOKIE_OPTIONS } from "@/lib/server-config";

/**
 * Same-origin proxy to the Magic Ride admin API.
 *
 * - The backend sends no CORS headers, so the browser cannot call it directly.
 * - The bearer token lives in an httpOnly cookie and is attached here, server-side.
 * - Only `admin/*` paths are forwarded; this panel has no business calling user APIs.
 */
type Ctx = { params: Promise<{ path: string[] }> };

const FORWARDED_RESPONSE_HEADERS = ["content-type", "content-disposition", "x-request-id"];

async function forward(request: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join("/");

  if (path[0] !== "admin" || path.some((s) => s === ".." || s === ".")) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN_PATH", message: "Only admin endpoints are proxied." } },
      { status: 403 },
    );
  }

  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Session expired. Please sign in again." } },
      { status: 401 },
    );
  }

  const target = `${API_BASE_URL}${API_PREFIX}/${joined}${request.nextUrl.search}`;
  const headers: HeadersInit = {
    Authorization: `Bearer ${token}`,
    Accept: request.headers.get("accept") ?? "application/json",
  };
  const hasBody = !["GET", "HEAD"].includes(request.method);
  if (hasBody) headers["Content-Type"] = request.headers.get("content-type") ?? "application/json";

  const key = request.headers.get("idempotency-key");
  if (key) headers["Idempotency-Key"] = key;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: { code: "UPSTREAM_UNREACHABLE", message: "Could not reach the Magic Ride API." } },
      { status: 502 },
    );
  }

  const outHeaders = new Headers();
  for (const h of FORWARDED_RESPONSE_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) outHeaders.set(h, v);
  }
  const response = new NextResponse(upstream.body, { status: upstream.status, headers: outHeaders });
  if (upstream.status === 401) {
    response.cookies.set(TOKEN_COOKIE, "", { ...TOKEN_COOKIE_OPTIONS, maxAge: 0 });
  }
  return response;
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
