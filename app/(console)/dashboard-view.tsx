"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Clock,
  RefreshCw,
  Siren,
  TrendingUp,
  Users,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, toPage, type AnyRecord } from "@/lib/api";
import { humanize, integer, isMoneyKey, money, relativeTime, todayISO } from "@/lib/format";
import { driverMap, rideMap, sosMap } from "@/lib/mappers";
import { findRows, findTotals, labelFor, toRevenuePoints } from "@/lib/reports";
import { useAdminMe, useClientValue } from "@/lib/hooks";
import { BarChart } from "@/components/ui/bar-chart";
import { EmptyState, ErrorState, PageHeader, StatCard } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Skeleton, StatusBadge } from "@/components/ui/primitives";
import { Tabs } from "@/components/ui/details";
import { PersonCell, RouteCell, VehicleTag } from "@/components/entities";

type Tile = { key: string; label: string; value: number };

/** Flattens up to two levels of numeric fields: `{rides: {today: 4}}` → "Rides · Today". */
function flattenSummary(data: unknown): Tile[] {
  const out: Tile[] = [];
  if (!data || typeof data !== "object") return out;
  for (const [k, v] of Object.entries(data as AnyRecord)) {
    if (typeof v === "number") out.push({ key: k, label: humanize(k), value: v });
    else if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k2, v2] of Object.entries(v as AnyRecord)) {
        if (typeof v2 === "number") out.push({ key: `${k}.${k2}`, label: `${humanize(k)} · ${humanize(k2)}`, value: v2 });
      }
    }
  }
  return out;
}

function tileVisual(key: string): { icon: LucideIcon; tone: "primary" | "success" | "warning" | "danger" | "info" } {
  if (/sos|alert|emergenc/i.test(key)) return { icon: Siren, tone: "danger" };
  if (/cancel|reject|fail/i.test(key)) return { icon: XCircle, tone: "danger" };
  if (/kyc|pending|review/i.test(key)) return { icon: Clock, tone: "warning" };
  if (/complete|approved/i.test(key)) return { icon: CheckCircle2, tone: "success" };
  if (isMoneyKey(key)) return { icon: Wallet, tone: "success" };
  if (/driver|online/i.test(key)) return { icon: Car, tone: "info" };
  if (/user|passenger|rider/i.test(key)) return { icon: Users, tone: "primary" };
  if (/ride|trip/i.test(key)) return { icon: Activity, tone: "primary" };
  return { icon: TrendingUp, tone: "primary" };
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function DashboardView() {
  const router = useRouter();
  const { data: me } = useAdminMe();
  const [range, setRange] = useState<"7" | "30" | "90">("30");
  const hello = useClientValue(greeting, "Welcome back");

  const summary = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => (await api.get("dashboard/summary")).data,
    refetchInterval: 60_000,
  });

  const revenue = useQuery({
    queryKey: ["revenue", range],
    queryFn: async () =>
      (await api.get("reports/revenue", { from: todayISO(-Number(range) + 1), to: todayISO() })).data,
  });

  const recentRides = useQuery({
    queryKey: ["dash-rides"],
    queryFn: async () => toPage(await api.get("rides", { limit: 6 })).items,
    refetchInterval: 30_000,
  });

  const openSos = useQuery({
    queryKey: ["dash-sos"],
    queryFn: async () => toPage(await api.get("sos", { status: "open", limit: 5 })).items,
    refetchInterval: 20_000,
  });

  const kycQueue = useQuery({
    queryKey: ["dash-kyc"],
    queryFn: async () => toPage(await api.get("drivers", { kycStatus: "submitted", limit: 5 })).items,
  });

  const tiles = flattenSummary(summary.data).slice(0, 8);
  const rows = findRows(revenue.data);
  const { points, primaryKey, secondaryKey } = toRevenuePoints(rows);
  const totals = findTotals(revenue.data).filter(([k]) => isMoneyKey(k)).slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow={hello + (me?.fullName ? `, ${me.fullName.split(" ")[0]}` : "")}
        title="Operations overview"
        description="Real-time snapshot of rides, drivers, safety alerts and revenue."
        actions={
          <Button
            size="sm"
            icon={<RefreshCw className="size-3.5" />}
            onClick={() => {
              summary.refetch();
              revenue.refetch();
              recentRides.refetch();
              openSos.refetch();
              kycQueue.refetch();
            }}
          >
            Refresh
          </Button>
        }
      />

      {/* KPI tiles */}
      {summary.error ? (
        <Card className="mb-6">
          <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {summary.isLoading
            ? Array.from({ length: 4 }).map((_, i) => <StatCard key={i} label="Loading" value="" loading />)
            : tiles.map((t) => {
                const v = tileVisual(t.key);
                const Icon = v.icon;
                return (
                  <StatCard
                    key={t.key}
                    label={t.label}
                    value={isMoneyKey(t.key) ? money(t.value, { decimals: false }) : integer(t.value)}
                    icon={<Icon className="size-4" />}
                    tone={v.tone}
                  />
                );
              })}
          {!summary.isLoading && tiles.length === 0 && (
            <Card className="col-span-full">
              <EmptyState title="No summary metrics yet" description="The dashboard summary returned no numeric fields." />
            </Card>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Revenue chart */}
        <Card className="xl:col-span-2">
          <CardHeader
            title="Revenue"
            description={`${labelFor(primaryKey)}${secondaryKey ? ` vs ${labelFor(secondaryKey).toLowerCase()}` : ""} per day`}
            actions={
              <Tabs
                value={range}
                onChange={setRange}
                options={[
                  { value: "7", label: "7D" },
                  { value: "30", label: "30D" },
                  { value: "90", label: "90D" },
                ]}
              />
            }
          />
          <div className="p-5">
            {totals.length > 0 && (
              <div className="mb-5 flex flex-wrap gap-8">
                {totals.map(([k, v]) => (
                  <div key={k}>
                    <p className="text-xs text-muted">{humanize(k)}</p>
                    <p className="tabular text-xl font-semibold">{money(v, { decimals: false })}</p>
                  </div>
                ))}
              </div>
            )}
            {revenue.error ? (
              <ErrorState error={revenue.error} onRetry={() => revenue.refetch()} />
            ) : revenue.isLoading ? (
              <Skeleton className="h-[220px] w-full" />
            ) : points.length ? (
              <BarChart
                data={points}
                format={(v) => money(v, { decimals: false })}
                primaryLabel={labelFor(primaryKey)}
                secondaryLabel={labelFor(secondaryKey)}
              />
            ) : (
              <EmptyState title="No revenue in this period" icon={<Wallet className="size-5" />} />
            )}
          </div>
        </Card>

        {/* SOS */}
        <Card className={openSos.data?.length ? "border-danger/40" : ""}>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Siren className="size-4 text-danger" /> Open SOS alerts
              </span>
            }
            description="Auto-refreshes every 20 seconds"
            actions={
              <Link href="/sos" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            }
          />
          {openSos.error ? (
            <ErrorState error={openSos.error} />
          ) : openSos.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : openSos.data?.length ? (
            <ul className="divide-y divide-border">
              {openSos.data.map((s) => (
                <li key={sosMap.id(s)}>
                  <Link href="/sos" className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/70">
                    <span className="pulse-danger flex size-8 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                      <Siren className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{sosMap.reporterName(s) ?? "Rider alert"}</p>
                      <p className="truncate text-xs text-muted">{sosMap.note(s) ?? "No note"}</p>
                    </div>
                    <span className="text-xs text-subtle">{relativeTime(sosMap.createdAt(s))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="All clear"
              description="No open emergency alerts."
              icon={<CheckCircle2 className="size-5 text-success" />}
            />
          )}
        </Card>

        {/* Recent rides */}
        <Card className="xl:col-span-2">
          <CardHeader
            title="Latest rides"
            actions={
              <Link href="/rides" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                All rides <ArrowUpRight className="size-3.5" />
              </Link>
            }
          />
          {recentRides.error ? (
            <ErrorState error={recentRides.error} />
          ) : recentRides.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : recentRides.data?.length ? (
            <ul className="divide-y divide-border">
              {recentRides.data.map((r) => (
                <li
                  key={rideMap.id(r)}
                  onClick={() => router.push(`/rides/${rideMap.id(r)}`)}
                  className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-4 px-5 py-3 hover:bg-surface-2/70 md:grid-cols-[180px_1fr_90px_110px]"
                >
                  <PersonCell name={rideMap.passengerName(r)} sub={rideMap.passengerPhone(r)} size={28} />
                  <div className="hidden md:block">
                    <RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact />
                  </div>
                  <div className="hidden md:block">
                    <VehicleTag type={rideMap.vehicleType(r)} />
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm font-medium">{money(rideMap.total(r))}</p>
                    <StatusBadge status={rideMap.status(r)} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No rides yet" />
          )}
        </Card>

        {/* KYC queue */}
        <Card>
          <CardHeader
            title="KYC review queue"
            description="Drivers waiting for document approval"
            actions={
              <Link href="/drivers" className="text-xs font-medium text-primary hover:underline">
                Review
              </Link>
            }
          />
          {kycQueue.error ? (
            <ErrorState error={kycQueue.error} />
          ) : kycQueue.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : kycQueue.data?.length ? (
            <ul className="divide-y divide-border">
              {kycQueue.data.map((d) => (
                <li key={driverMap.id(d)}>
                  <Link
                    href={`/drivers/${driverMap.id(d)}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/70"
                  >
                    <PersonCell name={driverMap.name(d)} sub={driverMap.phone(d) ?? driverMap.city(d)} size={28} />
                    <span className="text-xs text-subtle">
                      {relativeTime(driverMap.submittedAt(d) ?? driverMap.createdAt(d))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Queue is empty" description="No drivers awaiting review." icon={<CheckCircle2 className="size-5 text-success" />} />
          )}
        </Card>
      </div>
    </>
  );
}
