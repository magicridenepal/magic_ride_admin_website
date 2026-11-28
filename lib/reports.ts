import type { AnyRecord } from "./api";
import { humanize, isMoneyKey, num, str } from "./format";
import type { ChartPoint } from "@/components/ui/bar-chart";

/** Finds the first array of row objects inside an unknown report payload. */
export function findRows(data: unknown): AnyRecord[] {
  if (Array.isArray(data)) return data.filter((r) => r && typeof r === "object") as AnyRecord[];
  if (data && typeof data === "object") {
    const d = data as AnyRecord;
    for (const k of ["items", "rows", "days", "daily", "series", "data", "breakdown", "byDay"]) {
      if (Array.isArray(d[k])) return findRows(d[k]);
    }
    const anyArr = Object.values(d).find((v) => Array.isArray(v) && v.length && typeof v[0] === "object");
    if (anyArr) return anyArr as AnyRecord[];
  }
  return [];
}

/** Scalar totals at the top level of a report payload (or inside `totals`/`summary`). */
export function findTotals(data: unknown): [string, number][] {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const d = data as AnyRecord;
  const source = (d.totals ?? d.summary ?? d) as AnyRecord;
  return Object.entries(source).filter(([, v]) => typeof v === "number") as [string, number][];
}

const DATE_KEYS = ["date", "day", "period", "bucket", "label"];

/** Builds chart points from rows: picks the date column and the main money columns. */
export function toRevenuePoints(rows: AnyRecord[]): {
  points: ChartPoint[];
  primaryKey?: string;
  secondaryKey?: string;
} {
  if (!rows.length) return { points: [] };
  const sample = rows[0];
  const numericKeys = Object.keys(sample).filter((k) => typeof sample[k] === "number");
  const moneyKeys = numericKeys.filter(isMoneyKey);
  const primaryKey =
    moneyKeys.find((k) => /gross|revenue|fare|total|gmv/i.test(k)) ?? moneyKeys[0] ?? numericKeys[0];
  const secondaryKey = moneyKeys.find((k) => /commission|net|platform/i.test(k) && k !== primaryKey);

  const points = rows.map((r) => {
    const rawLabel = str(r, ...DATE_KEYS) ?? "";
    const d = new Date(rawLabel);
    const label = Number.isNaN(d.getTime())
      ? rawLabel
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return {
      label,
      value: (primaryKey && num(r, primaryKey)) || 0,
      secondary: secondaryKey ? num(r, secondaryKey) ?? 0 : undefined,
    };
  });
  return { points, primaryKey, secondaryKey };
}

export function labelFor(key: string | undefined) {
  return key ? humanize(key) : "Value";
}
