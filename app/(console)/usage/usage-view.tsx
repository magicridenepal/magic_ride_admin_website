"use client";

import { useQuery } from "@tanstack/react-query";
import { Plug } from "lucide-react";
import { api, type AnyRecord } from "@/lib/api";
import { humanize } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { AutoFields, formatValue, RawJson } from "@/components/ui/details";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Card, CardHeader, Skeleton } from "@/components/ui/primitives";

/** Splits the usage payload into one card per provider/service. */
function groups(data: unknown): [string, unknown][] {
  if (!data || typeof data !== "object") return [];
  const rows = findRows(data);
  if (rows.length && rows[0] && ("provider" in rows[0] || "service" in rows[0] || "name" in rows[0])) {
    return rows.map((r) => [String(r.provider ?? r.service ?? r.name), r]);
  }
  const entries = Object.entries(data as AnyRecord);
  const objects = entries.filter(([, v]) => v && typeof v === "object" && !Array.isArray(v));
  const scalars = entries.filter(([, v]) => v === null || typeof v !== "object");
  return [...(scalars.length ? [["Overview", Object.fromEntries(scalars)] as [string, unknown]] : []), ...objects];
}

export function UsageView() {
  const q = useQuery({
    queryKey: ["usage"],
    queryFn: async () => (await api.get("usage/third-party")).data,
    refetchInterval: 5 * 60_000,
  });
  const g = groups(q.data);

  return (
    <>
      <PageHeader
        title="Third-party API usage"
        description="Consumption of paid external services (maps, SMS, payments, push) to keep costs in check."
      />
      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </Card>
      ) : q.isLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : g.length === 0 ? (
        <Card>
          <EmptyState title="No usage recorded" icon={<Plug className="size-5" />} />
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {g.map(([name, value]) => {
            const nestedRows = findRows(value);
            return (
              <Card key={name}>
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-md bg-primary-soft text-primary">
                        <Plug className="size-3.5" />
                      </span>
                      {humanize(name)}
                    </span>
                  }
                />
                <div className="space-y-4 p-5">
                  <AutoFields data={value} columns={2} />
                  {nestedRows.length > 0 && (
                    <table className="w-full text-sm">
                      <tbody>
                        {nestedRows.slice(0, 12).map((r, i) => (
                          <tr key={i} className="border-t border-border">
                            {Object.entries(r)
                              .filter(([, v]) => v === null || typeof v !== "object")
                              .slice(0, 4)
                              .map(([k, v]) => (
                                <td key={k} className="tabular py-2 pr-3">
                                  <span className="block text-[10px] text-subtle">{humanize(k)}</span>
                                  {formatValue(k, v)}
                                </td>
                              ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {q.data !== undefined && (
        <div className="mt-6">
          <RawJson data={q.data} />
        </div>
      )}
    </>
  );
}
