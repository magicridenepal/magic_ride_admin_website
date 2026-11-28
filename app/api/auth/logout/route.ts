import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE } from "@/lib/server-config";

export async function POST(request: NextRequest) {
  // Admin tokens have no dedicated revoke endpoint in the API; dropping the cookie ends the session.
  void request;
  const response = NextResponse.json({ data: { ok: true } });
  response.cookies.set(TOKEN_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true });
  return response;
}
