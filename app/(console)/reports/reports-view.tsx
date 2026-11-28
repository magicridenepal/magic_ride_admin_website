"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Wallet } from "lucide-react";
import { useState } from "react";
import { useClientValue } from "@/lib/hooks";
import { toast } from "sonner";
import { api, request, type AnyRecord } from "@/lib/api";
import { formatValue } from "@/components/ui/details";
import { humanize, integer, isMoneyKey, money, todayISO } from "@/lib/format";
import { RIDE_STATUSES } from "@/lib/mappers";
import { findRows, findTotals, labelFor, toRevenuePoints } from "@/lib/reports";
import { BarChart } from "@/components/ui/bar-chart";
import { EmptyState, ErrorState, PageHeader, StatCard } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";

const PRESETS = [
  { label: "Today", days: 0 },
  { label: "7 days", days: 6 },
  { label: "30 days", days: 29 },
  { label: "90 days", days: 89 },
];

function GenericTable({ rows }: { rows: AnyRecord[] }) {
  const cols = Array.from(
    rows.slice(0, 50).reduce((set, r) => {
      Object.entries(r).forEach(([k, v]) => (v === null || typeof v !== "object") && set.add(k));
      return set;
    }, new Set<string>()),
  ).slice(0, 10);
  return (
    <div className="scroll-thin max-h-[480px] overflow-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="sticky top-0 bg-surface-2">
          <tr className="text-left text-[11px] uppercase tracking-wide text-subtle">
            {cols.map((c) => (
              <th key={c} className="whitespace-nowrap px-4 py-2.5 font-semibold">{humanize(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="tabular border-b border-border last:border-0">
              {cols.map((c) => (
                <td key={c} className="whitespace-nowrap px-4 py-2.5">{formatValue(c, r[c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReportsView() {
  // "Today" is read on the client only, so the page stays prerenderable.
  const today = useClientValue(() => todayISO(), "");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const from = range?.from ?? (today ? todayISO(-29) : "");
  const to = range?.to ?? today;
  const setFrom = (v: string) => setRange({ from: v, to });
  const setTo = (v: string) => setRange({ from, to: v });
  const ready = Boolean(from && to);
  const [status, setStatus] = useState("");
  const [downloading, setDownloading] = useState(false);

  const revenue = useQuery({
    queryKey: ["report-revenue", from, to],
    enabled: ready,
    queryFn: async () => (await api.get("reports/revenue", { from, to })).data,
  });
  const rides = useQuery({
    queryKey: ["report-rides", from, to, status],
    enabled: ready,
    queryFn: async () => (await api.get("reports/rides", { from, to, status, format: "json" })).data,
  });

  async function downloadCsv() {
    setDownloading(true);
    try {
      const { data } = await request<string>("GET", "reports/rides", { query: { from, to, status, format: "csv" } });
      const csv = typeof data === "string" ? data : JSON.stringify(data);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `magic-ride-rides_${from}_${to}${status ? `_${status}` : ""}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } catch (e) {
      toast.error("Export failed", { description: (e as Error).message });
    } finally {
      setDownloading(false);
    }
  }

  const revRows = findRows(revenue.data);
  const { points, primaryKey, secondaryKey } = toRevenuePoints(revRows);
  const revTotals = findTotals(revenue.data);
  const rideRows = findRows(rides.data);
  const rideTotals = findTotals(rides.data);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Revenue and ride analytics for any period. Export ride-level data as CSV for finance."
        actions={
          <Button variant="primary" icon={<Download className="size-4" />} loading={downloading} onClick={downloadCsv}>
            Export rides CSV
          </Button>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center gap-3 p-4">
        <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
          {PRESETS.map((p) => {
            const f = today ? todayISO(-p.days) : "";
            const active = Boolean(today) && from === f && to === today;
            return (
              <button
                key={p.label}
                onClick={() => {
                  setRange({ from: todayISO(-p.days), to: todayISO() });
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${active ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-40" aria-label="From" />
          <span className="text-xs text-subtle">to</span>
          <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44" aria-label="Ride status">
          <option value="">All ride statuses</option>
          {RIDE_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </Select>
      </Card>

      {/* Revenue */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {revenue.isPending
          ? [0, 1, 2, 3].map((i) => <StatCard key={i} label="…" value="" loading />)
          : revTotals.slice(0, 4).map(([k, v]) => (
              <StatCard
                key={k}
                label={humanize(k)}
                value={isMoneyKey(k) ? money(v, { decimals: false }) : integer(v)}
                icon={<Wallet className="size-4" />}
                tone={/commission|net|platform/i.test(k) ? "success" : "primary"}
              />
            ))}
      </div>

      <Card className="mb-6">
        <CardHeader title="Revenue by day" description={`${labelFor(primaryKey)}${secondaryKey ? ` with ${labelFor(secondaryKey).toLowerCase()}` : ""}`} />
        <div className="p-5">
          {revenue.error ? (
            <ErrorState error={revenue.error} onRetry={() => revenue.refetch()} />
          ) : revenue.isPending ? (
            <LogoLoader label="Loading chart…" className="h-[260px]" />
          ) : points.length ? (
            <BarChart data={points} height={260} format={(v) => money(v, { decimals: false })} primaryLabel={labelFor(primaryKey)} secondaryLabel={labelFor(secondaryKey)} />
          ) : (
            <EmptyState title="No revenue recorded in this period" />
          )}
        </div>
        {revRows.length > 0 && (
          <div className="border-t border-border">
            <GenericTable rows={revRows} />
          </div>
        )}
      </Card>

      {/* Rides */}
      <Card>
        <CardHeader
          title="Rides report"
          description={rideRows.length ? `${rideRows.length.toLocaleString()} rows` : undefined}
          actions={
            <Button size="sm" icon={<FileSpreadsheet className="size-3.5" />} loading={downloading} onClick={downloadCsv}>
              CSV
            </Button>
          }
        />
        {rideTotals.length > 0 && (
          <div className="flex flex-wrap gap-8 border-b border-border px-5 py-4">
            {rideTotals.map(([k, v]) => (
              <div key={k}>
                <p className="text-xs text-muted">{humanize(k)}</p>
                <p className="tabular text-lg font-semibold">{isMoneyKey(k) ? money(v) : integer(v)}</p>
              </div>
            ))}
          </div>
        )}
        {rides.error ? (
          <ErrorState error={rides.error} onRetry={() => rides.refetch()} />
        ) : rides.isPending ? (
          <LogoLoader label="Loading…" />
        ) : rideRows.length ? (
          <GenericTable rows={rideRows} />
        ) : (
          <EmptyState title="No rides in this period" />
        )}
      </Card>
    </>
  );
}
