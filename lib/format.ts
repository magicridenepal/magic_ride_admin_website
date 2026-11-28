import type { AnyRecord } from "./api";

/**
 * Read the first defined value from a list of dot-paths.
 * The admin responses are untyped in the OpenAPI spec, so screens read fields defensively.
 */
export function pick<T = unknown>(obj: unknown, ...paths: string[]): T | undefined {
  for (const p of paths) {
    let cur: unknown = obj;
    for (const key of p.split(".")) {
      if (cur && typeof cur === "object") cur = (cur as AnyRecord)[key];
      else {
        cur = undefined;
        break;
      }
    }
    if (cur !== undefined && cur !== null && cur !== "") return cur as T;
  }
  return undefined;
}

export function str(obj: unknown, ...paths: string[]): string | undefined {
  const v = pick(obj, ...paths);
  if (v === undefined) return undefined;
  return typeof v === "object" ? undefined : String(v);
}

export function num(obj: unknown, ...paths: string[]): number | undefined {
  const v = pick(obj, ...paths);
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}

/** All monetary values in the API are integer paisa (1 NPR = 100 paisa). */
export function money(paisa: number | undefined | null, opts: { decimals?: boolean } = {}): string {
  if (paisa === undefined || paisa === null || !Number.isFinite(paisa)) return "—";
  const rupees = paisa / 100;
  return `Rs ${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: opts.decimals === false ? 0 : rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: opts.decimals === false ? 0 : 2,
  })}`;
}

export function compact(n: number | undefined | null): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function integer(n: number | undefined | null): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-IN");
}

export function dateTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function dateOnly(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function relativeTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  const diff = (Date.now() - d.getTime()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];
  for (const [unit, secs] of units) {
    if (abs >= secs || unit === "second") return rtf.format(-Math.round(diff / secs), unit);
  }
  return "";
}

export function humanize(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

export function shortId(id: unknown): string {
  const s = String(id ?? "");
  return s.length > 10 ? `${s.slice(0, 8)}…` : s || "—";
}

export function initials(name: string | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Keys that hold paisa amounts – used when rendering unknown objects generically. */
const MONEY_KEY = /(fare|revenue|amount|earning|commission|gross|net|payout|balance|fee|price|paisa|gmv)/i;
const COUNT_KEY = /(count|rides|trips|users|drivers|passengers|number|num|qty|bps|multiplier|percent|rate|km|minute|seconds)/i;

export function isMoneyKey(key: string): boolean {
  return MONEY_KEY.test(key) && !COUNT_KEY.test(key.replace(MONEY_KEY, ""));
}

export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}
