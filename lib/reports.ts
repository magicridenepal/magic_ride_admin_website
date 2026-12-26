import type { AnyRecord } from "./api";
import { num, str } from "./format";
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

/** The API sends money as {amount, currency} in paisa; some fields are plain paisa numbers. */
export function paisa(obj: unknown, key: string): number | undefined {
  return num(obj, `${key}.amount`, key);
}

export interface MoneyRow {
  key: string;
  rides: number;
  gross: number;
  share: number;
}

export interface RevenueReport {
  rides: number;
  gross: number;
  share: number;
  owed: number;
  byDay: MoneyRow[];
  byVehicle: MoneyRow[];
}

function moneyRows(rows: unknown, keyField: string): MoneyRow[] {
  if (!Array.isArray(rows)) return [];
  return (rows as AnyRecord[]).map((r) => ({
    key: str(r, keyField) ?? "",
    rides: num(r, "rides") ?? 0,
    gross: paisa(r, "gross") ?? 0,
    share: paisa(r, "commission") ?? 0,
  }));
}

/** GET reports/revenue */
export function readRevenue(data: unknown): RevenueReport {
  const d = (data ?? {}) as AnyRecord;
  return {
    rides: num(d, "rides") ?? 0,
    gross: paisa(d, "gross") ?? 0,
    share: paisa(d, "commission") ?? 0,
    owed: paisa(d, "commissionOutstanding") ?? 0,
    byDay: moneyRows(d.byDay, "day"),
    byVehicle: moneyRows(d.byVehicleType, "vehicleType"),
  };
}

export function dayLabel(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/**
 * One chart point per calendar day. The API leaves out days without rides, which would
 * squash quiet weeks together, so the gaps are filled with zero.
 */
export function moneyPerDay(rows: MoneyRow[], from: string, to: string): ChartPoint[] {
  if (!rows.length || !from || !to) return [];
  const byDay = new Map(rows.map((r) => [r.key.slice(0, 10), r]));
  const points: ChartPoint[] = [];
  const day = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (day <= end && points.length < 400) {
    const iso = day.toISOString().slice(0, 10);
    const row = byDay.get(iso);
    points.push({ label: dayLabel(iso), value: row?.gross ?? 0, secondary: row?.share ?? 0 });
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return points;
}
