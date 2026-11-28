"use client";

import { Search, Star } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { AnyRecord } from "@/lib/api";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { dateOnly, relativeTime } from "@/lib/format";
import { driverMap, KYC_LABELS, KYC_STATUSES } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/feedback";
import { Badge, Card, Input, StatusBadge } from "@/components/ui/primitives";
import { Tabs } from "@/components/ui/details";
import { PersonCell, VehicleTag } from "@/components/entities";

export function DriversView() {
  const router = useRouter();
  // ?q= and ?kyc= let other pages (global search, dashboard) open this list pre-filtered
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const urlKyc = params.get("kyc") ?? (urlQ ? "all" : "pending");
  const [kyc, setKyc] = useState<string>(urlKyc);
  const [q, setQ] = useState(urlQ);
  const [seen, setSeen] = useState(`${urlQ}|${urlKyc}`);
  if (seen !== `${urlQ}|${urlKyc}`) {
    setSeen(`${urlQ}|${urlKyc}`);
    setQ(urlQ);
    setKyc(urlKyc);
  }
  const debouncedQ = useDebounced(q.trim());
  const list = useCursorList<AnyRecord>("drivers", { kycStatus: kyc === "all" ? "" : kyc, q: debouncedQ }, { limit: 25 });

  const columns: Column<AnyRecord>[] = [
    {
      key: "driver",
      header: "Driver",
      cell: (d) => <PersonCell name={driverMap.name(d)} sub={driverMap.phone(d)} avatar={driverMap.avatar(d)} />,
    },
    { key: "city", header: "City", cell: (d) => driverMap.city(d) ?? <span className="text-subtle">—</span> },
    {
      key: "vehicle",
      header: "Vehicle",
      cell: (d) => {
        const v = driverMap.vehicles(d)[0];
        return v ? (
          <div className="leading-tight">
            <VehicleTag type={String(v.vehicleType ?? "")} />
            <p className="font-mono text-[11px] text-subtle">{String(v.plateNumber ?? "")}</p>
          </div>
        ) : (
          <span className="text-xs text-subtle">None</span>
        );
      },
    },
    {
      key: "license",
      header: "License",
      cell: (d) => (
        <div className="leading-tight">
          <p className="font-mono text-xs">{driverMap.license(d) ?? "—"}</p>
          {driverMap.licenseExpiry(d) && (
            <p className="text-[11px] text-subtle">exp. {dateOnly(driverMap.licenseExpiry(d))}</p>
          )}
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      cell: (d) =>
        driverMap.rating(d) !== undefined ? (
          <span className="inline-flex items-center gap-1 text-sm">
            <Star className="size-3.5 fill-warning text-warning" /> {driverMap.rating(d)!.toFixed(1)}
          </span>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    {
      key: "online",
      header: "Availability",
      cell: (d) =>
        driverMap.online(d) === undefined ? (
          <span className="text-subtle">—</span>
        ) : driverMap.online(d) ? (
          <Badge tone="success" dot>Online</Badge>
        ) : (
          <Badge dot>Offline</Badge>
        ),
    },
    { key: "kyc", header: "KYC", cell: (d) => <StatusBadge status={driverMap.kycStatus(d)} /> },
    {
      key: "submitted",
      header: "Updated",
      cell: (d) => (
        <span className="whitespace-nowrap text-xs text-muted">
          {relativeTime(driverMap.submittedAt(d) ?? driverMap.createdAt(d))}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Drivers & KYC"
        description="Review driver applications, verify documents and manage the driver fleet."
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Tabs
            value={kyc}
            onChange={setKyc}
            options={[
              ...KYC_STATUSES.map((s) => ({ value: s, label: KYC_LABELS[s] ?? s })),
              { value: "all", label: "All drivers" },
            ]}
          />
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input placeholder="Name, phone or plate…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(d, i) => driverMap.id(d) ?? String(i)}
          onRowClick={(d) => router.push(`/drivers/${driverMap.id(d)}`)}
        />
        <CursorPager
          page={list.page}
          hasNext={list.hasNext}
          onNext={list.next}
          onPrev={list.prev}
          count={list.data?.items.length}
          loading={list.isFetching}
        />
      </Card>
    </>
  );
}
