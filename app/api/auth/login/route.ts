import { NextResponse, type NextRequest } from "next/server";
import {
  API_BASE_URL,
  API_PREFIX,
  DEFAULT_SESSION_SECONDS,
  TOKEN_COOKIE,
} from "@/lib/server-config";

type AnyRecord = Record<string, unknown>;

/** The login payload shape is not documented, so accept the common spellings. */
function extractToken(data: AnyRecord | undefined): string | undefined {
  if (!data) return undefined;
  const tokens = (data.tokens ?? data.token) as AnyRecord | string | undefined;
  const candidates = [
    data.accessToken,
    data.access_token,
    typeof tokens === "string" ? tokens : undefined,
    typeof tokens === "object" ? tokens?.accessToken : undefined,
    typeof tokens === "object" ? tokens?.access_token : undefined,
    typeof tokens === "object" ? tokens?.access : undefined,
  ];
  return candidates.find((c): c is string => typeof c === "string" && c.length > 0);
}

function extractTtl(data: AnyRecord | undefined): number {
  const raw =
    data?.expiresIn ?? data?.expires_in ?? (data?.tokens as AnyRecord | undefined)?.expiresIn;
  const n = Number(raw);
  return Number.isFinite(n) && n > 60 ? n : DEFAULT_SESSION_SECONDS;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid JSON body." } },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE_URL}${API_PREFIX}/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: { code: "UPSTREAM_UNREACHABLE", message: "Could not reach the Magic Ride API." } },
      { status: 502 },
    );
  }

  const payload = (await upstream.json().catch(() => null)) as AnyRecord | null;
  if (!upstream.ok || !payload) {
    return NextResponse.json(
      payload ?? { error: { code: "UPSTREAM_ERROR", message: "Login failed." } },
      { status: upstream.status || 502 },
    );
  }

  const data = payload.data as AnyRecord | undefined;
  const token = extractToken(data);
  if (!token) {
    return NextResponse.json(
      {
        error: {
          code: "NO_TOKEN",
          message: "Login succeeded but the API did not return an access token.",
        },
      },
      { status: 502 },
    );
  }

  // Strip tokens before returning anything to the browser.
  const admin = (data?.admin ?? data?.user ?? data?.staff ?? null) as AnyRecord | null;
  const response = NextResponse.json({ data: { admin }, meta: payload.meta ?? null });
  response.cookies.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: extractTtl(data),
  });
  return response;
}
