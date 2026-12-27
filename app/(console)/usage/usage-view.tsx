"use client";

import { useQuery } from "@tanstack/react-query";
import { api, type AnyRecord } from "@/lib/api";
import { humanize, integer, num, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { RawJson } from "@/components/ui/details";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Card, cx } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";

/** What each outside service does for us, in plain words. */
const SERVICES: Record<string, { name: string; use: string }> = {
  google_places: { name: "Google place search", use: "When someone types where they want to go" },
  google_routes: { name: "Google routes and travel times", use: "To draw the road and work out distance and price" },
  google_geocoding: { name: "Google address lookup", use: "To turn a point on the map into an address" },
  google_geocode: { name: "Google address lookup", use: "To turn a point on the map into an address" },
  sms: { name: "SMS", use: "Login codes and SOS messages" },
  cloudinary: { name: "Photo storage (Cloudinary)", use: "Driver documents and profile photos" },
};

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function monthName(month: string | undefined) {
  const d = new Date(`${month}-01T00:00:00`);
  return Number.isNaN(d.getTime()) ? "This month" : d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export function UsageView() {
  const q = useQuery({
    queryKey: ["usage"],
    queryFn: async () => (await api.get<AnyRecord>("usage/third-party")).data,
    refetchInterval: 5 * 60_000,
  });
  const rows = findRows((q.data as AnyRecord | undefined)?.providers).sort(
    (a, b) => (num(b, "estCostUsd") ?? 0) - (num(a, "estCostUsd") ?? 0),
  );
  const total = rows.reduce((sum, r) => sum + (num(r, "estCostUsd") ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Service costs"
        description="What we spend on outside services like Google Maps and SMS. Limits can be changed in App settings, under Monthly spending limits."
      />
      <Card className="overflow-hidden">
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.isLoading ? (
          <LogoLoader label="Loading…" />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing used yet this month" />
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4">
              <h2 className="text-[15px] font-semibold">{monthName(str(q.data, "month"))}</h2>
              <p className="tabular text-sm text-muted">
                About <span className="text-lg font-semibold text-fg">{usd(total)}</span> so far
              </p>
            </div>
            <ul>
              {rows.map((r, i) => {
                const key = str(r, "provider") ?? String(i);
                const service = SERVICES[key];
                const cost = num(r, "estCostUsd") ?? 0;
                const limit = num(r, "budgetUsd");
                const used = limit ? (cost / limit) * 100 : undefined;
                const high = used !== undefined && used >= 80;
                return (
                  <li key={key} className="grid items-center gap-x-8 gap-y-2 border-t border-border px-5 py-4 md:grid-cols-[minmax(0,1fr)_7rem_18rem]">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{service?.name ?? humanize(key)}</p>
                      {service && <p className="text-[13px] text-muted">{service.use}</p>}
                    </div>
                    <p className="tabular text-sm text-muted">{integer(num(r, "calls"))} uses</p>
                    <div>
                      <p className="tabular flex justify-between gap-3 text-sm">
                        <span>
                          <span className="font-medium">{usd(cost)}</span>
                          {limit ? <span className="text-muted"> of {usd(limit)}</span> : <span className="text-muted">, no limit set</span>}
                        </span>
                        {used !== undefined && (
                          <span className={high ? "font-medium text-danger" : "text-muted"}>
                            {used >= 100 ? "Over the limit" : high ? `${Math.round(used)}%, near the limit` : `${Math.round(used)}%`}
                          </span>
                        )}
                      </p>
                      {used !== undefined && (
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-sm bg-surface-2">
                          <div className={cx("h-full", high ? "bg-danger" : "bg-chart")} style={{ width: `${Math.min(100, used)}%` }} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
      {q.data !== undefined && (
        <div className="mt-6">
          <RawJson data={q.data} />
        </div>
      )}
    </>
  );
}
