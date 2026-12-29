"use client";

/**
 * Typed-ish client for the Magic Ride admin API.
 * All requests go through the same-origin proxy at /api/backend/*, which attaches the
 * bearer token from the httpOnly session cookie.
 *
 * The API wraps every response as `{ data, meta }` or `{ error, meta }`.
 */

export type AnyRecord = Record<string, unknown>;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    public requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Envelope<T = unknown> {
  data: T;
  meta: AnyRecord | null;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function toQueryString(query?: Query): string {
  if (!query) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function onUnauthenticated() {
  if (typeof window === "undefined") return;
  if (window.location.pathname === "/login") return;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  // Full reload on purpose: drops every cached query belonging to the expired session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/login?next=${next}&expired=1`;
}

/** Turns FastAPI-style validation details into a readable sentence. */
function describeDetails(details: unknown): string | undefined {
  if (!Array.isArray(details)) return undefined;
  const parts = details
    .map((d) => {
      if (!d || typeof d !== "object") return null;
      const loc = Array.isArray((d as AnyRecord).loc)
        ? ((d as AnyRecord).loc as unknown[]).filter((x) => x !== "body").join(".")
        : (d as AnyRecord).field;
      const msg = (d as AnyRecord).issue ?? (d as AnyRecord).msg ?? (d as AnyRecord).message;
      return msg ? `${loc ? `${loc}: ` : ""}${msg}` : null;
    })
    .filter(Boolean);
  return parts.length ? parts.join("; ") : undefined;
}

export async function request<T = unknown>(
  method: string,
  path: string,
  options: { query?: Query; body?: unknown; raw?: boolean; key?: string } = {},
): Promise<Envelope<T>> {
  const url = `/api/backend/admin/${path.replace(/^\/+/, "")}${toQueryString(options.query)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.key ? { "Idempotency-Key": options.key } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Network error. Check your connection and try again.");
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (res.ok && !contentType.includes("json")) {
    return { data: (await res.text()) as T, meta: null };
  }

  const payload = (await res.json().catch(() => null)) as AnyRecord | null;

  if (!res.ok) {
    const err = (payload?.error ?? payload?.detail ?? {}) as AnyRecord;
    const details = err.details ?? (Array.isArray(payload?.detail) ? payload?.detail : undefined);
    const message =
      describeDetails(details) ??
      (typeof err.message === "string" ? err.message : undefined) ??
      (typeof payload?.detail === "string" ? (payload.detail as string) : undefined) ??
      `Request failed (${res.status})`;
    if (res.status === 401) onUnauthenticated();
    throw new ApiError(
      res.status,
      typeof err.code === "string" ? err.code : `HTTP_${res.status}`,
      message,
      details,
      (payload?.meta as AnyRecord | undefined)?.requestId as string | undefined,
    );
  }

  return {
    data: (payload && "data" in payload ? payload.data : payload) as T,
    meta: (payload?.meta as AnyRecord | null) ?? null,
  };
}

export const api = {
  get: <T = unknown>(path: string, query?: Query) => request<T>("GET", path, { query }),
  /** With a key the server does the same request only once, also when it is sent again after a lost connection. */
  post: <T = unknown>(path: string, body?: unknown, key?: string) => request<T>("POST", path, { body: body ?? {}, key }),
  put: <T = unknown>(path: string, body?: unknown) => request<T>("PUT", path, { body }),
  patch: <T = unknown>(path: string, body?: unknown) => request<T>("PATCH", path, { body: body ?? {} }),
  delete: <T = unknown>(path: string) => request<T>("DELETE", path),
};

/* ------------------------------------------------------------------ */
/* Pagination helpers – the API uses cursor pagination via `meta`.    */
/* ------------------------------------------------------------------ */

export interface Page<T = AnyRecord> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export function toPage<T = AnyRecord>(env: Envelope<unknown>): Page<T> {
  const data = env.data as unknown;
  const meta = env.meta ?? {};
  let items: unknown[] = [];
  if (Array.isArray(data)) items = data;
  else if (data && typeof data === "object") {
    const d = data as AnyRecord;
    const arr = d.items ?? d.results ?? d.rows ?? d.data ?? Object.values(d).find(Array.isArray);
    if (Array.isArray(arr)) items = arr;
  }
  const page = (meta.page ?? meta.pagination ?? {}) as AnyRecord;
  const dataObj = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as AnyRecord;
  const next =
    meta.nextCursor ?? meta.next_cursor ?? page.nextCursor ?? page.next_cursor ?? dataObj.nextCursor ?? null;
  const total = meta.total ?? page.total ?? dataObj.total;
  return {
    items: items as T[],
    nextCursor: typeof next === "string" && next ? next : null,
    total: typeof total === "number" ? total : undefined,
  };
}

/** Logout via the local auth route (clears the httpOnly cookie). */
export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  // Full reload on purpose: clears all in-memory data from the previous session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/login";
}
