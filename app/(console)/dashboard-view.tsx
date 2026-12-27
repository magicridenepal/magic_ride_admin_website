"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api, ApiError, toPage } from "@/lib/api";
import { integer, money, num, relativeTime, todayISO } from "@/lib/format";
import { useClientValue } from "@/lib/hooks";
import { driverMap, rideMap, sosMap } from "@/lib/mappers";
import { moneyPerDay, paisa, readRevenue } from "@/lib/reports";
import { BarChart } from "@/components/ui/bar-chart";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Card, CardHeader, cx, StatusBadge } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { PersonCell, RidePrice, RouteCell, VehicleTag } from "@/components/entities";

function SeeAll({ href, children = "See all" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="text-[13px] font-medium text-primary hover:underline">
      {children}
    </Link>
  );
}

/** One line of the "Needs your attention" list. */
function Todo({ count, text, href, action, urgent }: { count: number; text: string; href?: string; action?: string; urgent?: boolean }) {
  const body = (
    <>
      <span
        className={cx(
          "tabular flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1.5 text-sm font-semibold",
          urgent ? "bg-danger text-white" : "bg-warning-soft text-warning",
        )}
      >
        {integer(count)}
      </span>
      <span className="min-w-0 flex-1 text-sm text-fg">{text}</span>
      {action && (
        <span className="flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-primary">
          {action} <ChevronRight className="size-4" />
        </span>
      )}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-5 py-3">{body}</div>
      )}
    </li>
  );
}

function Attention({ summary }: { summary: unknown }) {
  const sos = num(summary, "safety.openSos") ?? 0;
  const drivers = num(summary, "drivers.kycPending") ?? 0;
  const complaints = num(summary, "safety.openIssues") ?? 0;

  if (!sos && !drivers && !complaints) {
    return (
      <Card className="mb-6 flex items-center gap-2.5 px-5 py-3.5 text-sm text-muted">
        <CheckCircle2 className="size-4 shrink-0 text-success" />
        Nothing is waiting for you. No SOS alerts, no new drivers to check and no open complaints.
      </Card>
    );
  }
  return (
    <Card className={cx("mb-6 overflow-hidden", sos > 0 && "border-danger/50")}>
      <h2 className="border-b border-border px-5 py-3 text-[15px] font-semibold">Needs your attention</h2>
      <ul className="divide-y divide-border">
        {sos > 0 && (
          <Todo
            urgent
            count={sos}
            text={sos === 1 ? "person pressed SOS and is waiting for help" : "people pressed SOS and are waiting for help"}
            href="/sos"
            action="Help now"
          />
        )}
        {drivers > 0 && (
          <Todo
            count={drivers}
            text={drivers === 1 ? "new driver is waiting for you to check their documents" : "new drivers are waiting for you to check their documents"}
            href="/drivers"
            action="Check"
          />
        )}
        {complaints > 0 && (
          <Todo
            count={complaints}
            text={complaints === 1 ? "complaint from a rider or driver is still open" : "complaints from riders or drivers are still open"}
          />
        )}
      </ul>
    </Card>
  );
}

function Figure({ label, value, note, href }: { label: string; value: string; note?: string; href: string }) {
  return (
    <Link href={href} className="block bg-surface px-5 py-4 transition-colors hover:bg-surface-2/60">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="tabular mt-0.5 text-2xl font-semibold leading-8 text-fg">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </Link>
  );
}

function TodayFigures({ summary }: { summary: unknown }) {
  const n = (path: string) => integer(num(summary, path) ?? 0);
  const revenue = (summary as { revenueToday?: unknown } | undefined)?.revenueToday;
  return (
    <section className="mb-6 overflow-hidden rounded-lg border border-border bg-border" aria-label="Today in numbers">
      <div className="grid gap-px sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <Figure
          href="/rides"
          label="Rides today"
          value={n("rides.today")}
          note={`${n("rides.completedToday")} completed, ${n("rides.cancelledToday")} cancelled, ${n("rides.noDriverToday")} found no driver`}
        />
        <Figure href="/live" label="Rides going on now" value={n("rides.active")} note={`${n("drivers.online")} of ${n("drivers.approved")} drivers are online`} />
        <Figure
          href="/reports"
          label="Fares today"
          value={money(paisa(revenue, "gross") ?? 0, { decimals: false })}
          note={`Magic Ride keeps ${money(paisa(revenue, "commission") ?? 0, { decimals: false })}`}
        />
        <Figure href="/users" label="New accounts today" value={n("users.newToday")} note={`${n("users.total")} accounts in total`} />
      </div>
    </section>
  );
}

const isForbidden = (e: unknown) => e instanceof ApiError && e.status === 403;

export function DashboardView() {
  const router = useRouter();
  const [range, setRange] = useState<"7" | "30" | "90">("30");
  const date = useClientValue(
    () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }),
    "",
  );

  const summary = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => (await api.get("dashboard/summary")).data,
    refetchInterval: 60_000,
  });

  const revenue = useQuery({
    queryKey: ["revenue", range],
    queryFn: async () => {
      const from = todayISO(-Number(range) + 1);
      const to = todayISO();
      const report = readRevenue((await api.get("reports/revenue", { from, to })).data);
      return { ...report, points: moneyPerDay(report.byDay, from, to) };
    },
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
    queryFn: async () => toPage(await api.get("drivers", { kycStatus: "pending", limit: 5 })).items,
  });

  return (
    <>
      <PageHeader title="Overview" description={date ? `${date}. The numbers update on their own every minute.` : "The numbers update on their own every minute."} />

      {summary.error ? (
        <Card className="mb-6">
          <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
        </Card>
      ) : summary.isLoading ? (
        <Card className="mb-6">
          <LogoLoader label="Loading today's numbers…" className="h-40" />
        </Card>
      ) : (
        <>
          <Attention summary={summary.data} />
          <TodayFigures summary={summary.data} />
        </>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {!isForbidden(revenue.error) && (
            <Card>
              <CardHeader
                title="Fares per day"
                description={
                  revenue.data
                    ? `${money(revenue.data.gross, { decimals: false })} from ${integer(revenue.data.rides)} completed rides`
                    : "From completed rides"
                }
                actions={
                  <Tabs
                    value={range}
                    onChange={setRange}
                    options={[
                      { value: "7", label: "7 days" },
                      { value: "30", label: "30 days" },
                      { value: "90", label: "90 days" },
                    ]}
                  />
                }
              />
              <div className="p-5">
                {revenue.error ? (
                  <ErrorState error={revenue.error} onRetry={() => revenue.refetch()} />
                ) : revenue.isLoading ? (
                  <LogoLoader label="Loading…" className="h-[256px]" />
                ) : revenue.data?.points.length ? (
                  <BarChart
                    data={revenue.data.points}
                    unit={100}
                    format={(v) => money(v, { decimals: false })}
                    primaryLabel="Riders paid"
                    secondaryLabel="Magic Ride's share"
                  />
                ) : (
                  <EmptyState title="No completed rides in these days" description="Try a longer period." />
                )}
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <CardHeader title="Latest rides" actions={<SeeAll href="/rides">See all rides</SeeAll>} />
            {recentRides.error ? (
              <ErrorState error={recentRides.error} onRetry={() => recentRides.refetch()} />
            ) : recentRides.isLoading ? (
              <LogoLoader label="Loading…" />
            ) : recentRides.data?.length ? (
              <ul className="divide-y divide-border">
                {recentRides.data.map((r) => (
                  <li
                    key={rideMap.id(r)}
                    onClick={() => router.push(`/rides/${rideMap.id(r)}`)}
                    className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3 hover:bg-surface-2/60 md:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_4rem_10rem]"
                  >
                    <PersonCell name={rideMap.passengerName(r)} sub={rideMap.passengerPhone(r)} size={28} />
                    <div className="hidden min-w-0 md:block">
                      <RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact />
                    </div>
                    <div className="hidden md:block">
                      <VehicleTag type={rideMap.vehicleType(r)} />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <RidePrice ride={r} />
                      <StatusBadge status={rideMap.status(r)} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No rides yet" description="Rides appear here as soon as someone books." />
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {!!openSos.data?.length && (
            <Card className="overflow-hidden border-danger/50">
              <CardHeader title="SOS: call these people" actions={<SeeAll href="/sos">Open</SeeAll>} />
              <ul className="divide-y divide-border">
                {openSos.data.map((s) => (
                  <li key={sosMap.id(s)} className="px-5 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-medium">{sosMap.reporterName(s) ?? "A rider or driver"}</p>
                      <span className="shrink-0 text-xs text-muted">{relativeTime(sosMap.createdAt(s))}</span>
                    </div>
                    {sosMap.reporterPhone(s) ? (
                      <a href={`tel:${sosMap.reporterPhone(s)}`} className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                        <Phone className="size-3.5" /> {sosMap.reporterPhone(s)}
                      </a>
                    ) : (
                      <Link href={sosMap.rideId(s) ? `/rides/${sosMap.rideId(s)}` : "/sos"} className="text-sm text-primary hover:underline">
                        Open the ride to find who it is
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {!isForbidden(kycQueue.error) && (
            <Card className="overflow-hidden">
              <CardHeader title="Drivers to check" actions={<SeeAll href="/drivers" />} />
              {kycQueue.error ? (
                <ErrorState error={kycQueue.error} onRetry={() => kycQueue.refetch()} />
              ) : kycQueue.isLoading ? (
                <LogoLoader label="Loading…" />
              ) : kycQueue.data?.length ? (
                <ul className="divide-y divide-border">
                  {kycQueue.data.map((d) => (
                    <li key={driverMap.id(d)}>
                      <Link href={`/drivers/${driverMap.id(d)}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/60">
                        <PersonCell name={driverMap.name(d)} sub={driverMap.city(d) ?? driverMap.phone(d)} avatar={driverMap.avatar(d)} size={28} />
                        <span className="shrink-0 text-xs text-muted">{relativeTime(driverMap.submittedAt(d) ?? driverMap.createdAt(d))}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted">No new drivers are waiting. They show up here after they send their documents.</p>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
