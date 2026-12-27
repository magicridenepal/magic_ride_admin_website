"use client";

import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { useClientValue } from "@/lib/hooks";
import { toast } from "sonner";
import { api, request, type AnyRecord } from "@/lib/api";
import { dateOnly, integer, money, num, pick, str, todayISO } from "@/lib/format";
import { RIDE_STATUSES } from "@/lib/mappers";
import { moneyPerDay, readRevenue, type MoneyRow } from "@/lib/reports";
import { BarChart } from "@/components/ui/bar-chart";
import { Tabs } from "@/components/ui/details";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, CardHeader, cx, Input, Select, statusLabel } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";

const PRESETS = [
  { value: "0", label: "Today" },
  { value: "6", label: "7 days" },
  { value: "29", label: "30 days" },
  { value: "89", label: "90 days" },
];

const rs = (v: number) => money(v, { decimals: false });

interface Col<T> {
  header: string;
  cell: (row: T) => string;
}

/** First column is the label, the rest are numbers lined up on the right. */
function NumberTable<T>({ rows, columns, className }: { rows: T[]; columns: Col<T>[]; className?: string }) {
  return (
    <div className={cx("scroll-thin overflow-auto", className)}>
      <table className="tabular w-full text-sm">
        <thead className="sticky top-0 bg-surface-2">
          <tr className="text-[13px] text-muted">
            {columns.map((c, i) => (
              <th key={c.header} className={cx("whitespace-nowrap px-3 py-2 sm:px-5 font-medium", i ? "text-right" : "text-left")}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={n} className="border-t border-border">
              {columns.map((c, i) => (
                <td key={c.header} className={cx("whitespace-nowrap px-3 py-2 sm:px-5", i ? "text-right" : "text-left")}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const moneyColumns = (first: Col<MoneyRow>): Col<MoneyRow>[] => [
  first,
  { header: "Rides", cell: (r) => integer(r.rides) },
  { header: "Riders paid", cell: (r) => rs(r.gross) },
  { header: "Our share", cell: (r) => rs(r.share) },
];

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="tabular mt-0.5 text-2xl font-semibold leading-8">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{note}</p>
    </div>
  );
}

export function ReportsView() {
  // "Today" is read on the client only, so the page stays prerenderable.
  const today = useClientValue(() => todayISO(), "");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const from = range?.from ?? (today ? todayISO(-29) : "");
  const to = range?.to ?? today;
  const ready = Boolean(from && to);
  const preset = today ? PRESETS.find((p) => to === today && from === todayISO(-Number(p.value)))?.value : undefined;
  const [status, setStatus] = useState("");
  const [downloading, setDownloading] = useState(false);

  const revenue = useQuery({
    queryKey: ["report-revenue", from, to],
    enabled: ready,
    queryFn: async () => readRevenue((await api.get("reports/revenue", { from, to })).data),
  });
  const rides = useQuery({
    queryKey: ["report-rides", from, to],
    enabled: ready,
    queryFn: async () => (await api.get<AnyRecord>("reports/rides", { from, to, format: "json" })).data,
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
      toast.success("File downloaded");
    } catch (e) {
      toast.error("Couldn't download the file", { description: (e as Error).message });
    } finally {
      setDownloading(false);
    }
  }

  const rev = revenue.data;
  const points = rev ? moneyPerDay(rev.byDay, from, to) : [];
  const totalRides = num(rides.data, "total") ?? 0;
  const byStatus = Object.entries(pick<Record<string, number>>(rides.data, "byStatus") ?? {}).sort((a, b) => b[1] - a[1]);
  const ridesByDay = pick<AnyRecord[]>(rides.data, "byDay") ?? [];

  return (
    <>
      <PageHeader title="Reports" description="Money and rides for the dates you choose." />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Tabs
          value={preset ?? ""}
          onChange={(v) => setRange({ from: todayISO(-Number(v)), to: todayISO() })}
          options={PRESETS}
        />
        <div className="flex items-center gap-2">
          <Input type="date" value={from} max={to} onChange={(e) => e.target.value && setRange({ from: e.target.value, to })} className="w-36" aria-label="From date" />
          <span className="text-[13px] text-muted">to</span>
          <Input type="date" value={to} min={from} onChange={(e) => e.target.value && setRange({ from, to: e.target.value })} className="w-36" aria-label="To date" />
        </div>
      </div>

      {revenue.error ? (
        <Card className="mb-6">
          <ErrorState error={revenue.error} onRetry={() => revenue.refetch()} />
        </Card>
      ) : !rev ? (
        <Card className="mb-6">
          <LogoLoader label="Loading money report…" className="h-[400px]" />
        </Card>
      ) : (
        <>
          <div className="mb-6 overflow-hidden rounded-lg border border-border bg-border">
            <div className="grid gap-px sm:grid-cols-2 xl:grid-cols-4">
              <Figure label="Riders paid" value={rs(rev.gross)} note="Full price of all completed rides" />
              <Figure label="Magic Ride's share" value={rs(rev.share)} note="What we earn from those rides" />
              <Figure label="Completed rides" value={integer(rev.rides)} note={rev.rides ? `${rs(rev.gross / rev.rides)} per ride on average` : "No rides in these dates"} />
              <Figure label="Drivers owe us now" value={rs(rev.owed)} note="Our share of cash rides, not paid to us yet" />
            </div>
          </div>

          <Card className="mb-6 overflow-hidden">
            <CardHeader title="Fares per day" />
            {points.length ? (
              <>
                <div className="p-5">
                  <BarChart data={points} height={240} unit={100} format={rs} primaryLabel="Riders paid" secondaryLabel="Magic Ride's share" />
                </div>
                <div className="grid border-t border-border lg:grid-cols-2 lg:divide-x lg:divide-border">
                  <NumberTable
                    className="max-h-80"
                    rows={[...rev.byDay].reverse()}
                    columns={moneyColumns({ header: "Day", cell: (r) => dateOnly(r.key) })}
                  />
                  <NumberTable
                    className="border-t border-border lg:border-t-0"
                    rows={rev.byVehicle}
                    columns={moneyColumns({ header: "Vehicle", cell: (r) => r.key.charAt(0).toUpperCase() + r.key.slice(1) })}
                  />
                </div>
              </>
            ) : (
              <EmptyState title="No completed rides in these dates" description="Choose other dates above." />
            )}
          </Card>
        </>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="How rides ended"
          description={rides.data ? `${integer(totalRides)} rides were booked in these dates` : undefined}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-48" aria-label="Which rides to download">
                <option value="">All rides</option>
                {RIDE_STATUSES.map((s) => (
                  <option key={s} value={s}>{`Only: ${statusLabel(s)}`}</option>
                ))}
              </Select>
              <Button icon={<Download className="size-4" />} loading={downloading} disabled={!ready} onClick={downloadCsv}>
                Download for Excel
              </Button>
            </div>
          }
        />
        {rides.error ? (
          <ErrorState error={rides.error} onRetry={() => rides.refetch()} />
        ) : !rides.data ? (
          <LogoLoader label="Loading…" />
        ) : totalRides ? (
          <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-border">
            <ul className="space-y-3.5 p-5">
              {byStatus.map(([key, count]) => (
                <li key={key}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span>{statusLabel(key)}</span>
                    <span className="tabular">
                      <span className="font-medium">{integer(count)}</span>
                      <span className="ml-2 inline-block w-9 text-right text-muted">{Math.round((count / totalRides) * 100)}%</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-sm bg-surface-2">
                    <div className="h-full rounded-sm bg-chart" style={{ width: `${(count / totalRides) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <NumberTable
              className="max-h-80 border-t border-border lg:border-t-0"
              rows={[...ridesByDay].reverse()}
              columns={[
                { header: "Day", cell: (r) => dateOnly(str(r, "day")) },
                { header: "Booked", cell: (r) => integer(num(r, "requested")) },
                { header: "Completed", cell: (r) => integer(num(r, "completed")) },
              ]}
            />
          </div>
        ) : (
          <EmptyState title="No rides in these dates" description="Choose other dates above." />
        )}
      </Card>
    </>
  );
}
