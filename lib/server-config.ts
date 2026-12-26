import "server-only";

export const API_BASE_URL = (
  process.env.API_BASE_URL ?? "https://web-production-76894.up.railway.app"
).replace(/\/+$/, "");

export const API_PREFIX = "/api/v1";

/** httpOnly cookie that carries the admin bearer token. Never readable from JS. */
export const TOKEN_COOKIE = "mr_admin_token";

/** Default session length when the backend does not report one (seconds). */
export const DEFAULT_SESSION_SECONDS = 60 * 60 * 12;

/**
 * Options for the login cookie. Logout and the API proxy clear it with the same options, so the
 * browser recognises it as the same cookie. `secure` follows NODE_ENV: Railway serves HTTPS.
 */
export const TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
