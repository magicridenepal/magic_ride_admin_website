"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, toPage, type AnyRecord, type Page } from "./api";
import { str } from "./format";

export function useDebounced<T>(value: T, delay = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/** The same key for the same form content, so sending a form twice saves it once. */
export function useRequestKey() {
  const last = useRef({ content: "", key: "" });
  return useCallback((body: unknown) => {
    const content = JSON.stringify(body);
    if (last.current.content !== content) last.current = { content, key: crypto.randomUUID() };
    return last.current.key;
  }, []);
}

const noopSubscribe = () => () => {};

/**
 * Reads a browser-only value (current date, URL, …) without breaking prerendering:
 * the server/prerender pass gets `fallback`, the client gets `read()` after hydration.
 * `read` must return a primitive so the snapshot is stable.
 */
export function useClientValue<T extends string | number | boolean>(read: () => T, fallback: T): T {
  return useSyncExternalStore(noopSubscribe, read, () => fallback);
}

type Filters = Record<string, string | number | boolean | null | undefined>;

/**
 * Cursor-paginated list. Keeps a cursor stack so "Previous" works, and resets to page 1
 * whenever the filters change.
 */
export function useCursorList<T = AnyRecord>(
  path: string,
  filters: Filters,
  opts: { limit?: number; refetchInterval?: number } = {},
) {
  const filterKey = JSON.stringify(filters);
  const [state, setState] = useState<{ key: string; cursors: (string | null)[] }>({
    key: filterKey,
    cursors: [null],
  });
  // Reset pagination when filters change (render-phase state adjustment).
  if (state.key !== filterKey) setState({ key: filterKey, cursors: [null] });

  const cursor = state.cursors[state.cursors.length - 1];
  const query = useQuery<Page<T>>({
    queryKey: ["list", path, filterKey, cursor, opts.limit],
    queryFn: async () =>
      toPage<T>(await api.get(path, { ...filters, limit: opts.limit ?? 20, cursor: cursor ?? undefined })),
    placeholderData: (prev) => prev,
    refetchInterval: opts.refetchInterval,
  });

  return {
    ...query,
    page: state.cursors.length,
    hasNext: Boolean(query.data?.nextCursor),
    next: () => {
      const nc = query.data?.nextCursor;
      if (nc) setState((s) => ({ ...s, cursors: [...s.cursors, nc] }));
    },
    prev: () => setState((s) => ({ ...s, cursors: s.cursors.length > 1 ? s.cursors.slice(0, -1) : s.cursors })),
  };
}

export type StaffRole = "super_admin" | "operations" | "support" | "finance";

export interface AdminProfile {
  raw: AnyRecord;
  id?: string;
  email?: string;
  fullName?: string;
  role?: StaffRole | string;
  totpEnabled?: boolean;
}

export function useAdminMe() {
  return useQuery<AdminProfile>({
    queryKey: ["admin-me"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await api.get<AnyRecord>("auth/me");
      const root = ((data?.admin ?? data?.staff ?? data?.user ?? data) as AnyRecord) ?? {};
      const totp = root.totpEnabled ?? root.totp_enabled ?? root.mfaEnabled;
      return {
        raw: root,
        id: str(root, "id"),
        email: str(root, "email"),
        fullName: str(root, "fullName", "full_name", "name"),
        role: str(root, "role", "roles.0"),
        totpEnabled: typeof totp === "boolean" ? totp : undefined,
      };
    },
  });
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super admin",
  operations: "Operations",
  support: "Support",
  finance: "Finance",
};
