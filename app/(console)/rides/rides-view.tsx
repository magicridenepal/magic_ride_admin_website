"use client";

import { Download, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { dateTime, money, relativeTime } from "@/lib/format";
import { rideMap, RIDE_STATUSES } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/feedback";
import { Button, Card, Input, Select, StatusBadge } from "@/components/ui/primitives";
import { IdChip } from "@/components/ui/details";
import { PersonCell, RouteCell, VehicleTag } from "@/components/entities";
import type { AnyRecord } from "@/lib/api";
import Link from "next/link";

export function RidesView() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // ?phone= lets the global search open this list pre-filtered
  const urlPhone = useSearchParams().get("phone") ?? "";
  const [phone, setPhone] = useState(urlPhone);
  const [seenPhone, setSeenPhone] = useState(urlPhone);
  if (seenPhone !== urlPhone) {
    setSeenPhone(urlPhone);
    setPhone(urlPhone);
  }
  const debouncedPhone = useDebounced(phone.trim());

  const list = useCursorList<AnyRecord>(
    "rides",
    { status, from, to, phone: debouncedPhone },
    { limit: 25, refetchInterval: 30_000 },
  );
  const hasFilters = Boolean(status || from || to || phone);

  const columns: Column<AnyRecord>[] = [
    { key: "id", header: "Ride", cell: (r) => <IdChip id={rideMap.id(r)} /> },
    {
      key: "passenger",
      header: "Passenger",
      cell: (r) => <PersonCell name={rideMap.passengerName(r)} sub={rideMap.passengerPhone(r)} size={28} />,
    },
    {
      key: "driver",
      header: "Driver",
      cell: (r) =>
        rideMap.driverName(r) || rideMap.driverPhone(r) ? (
          <PersonCell name={rideMap.driverName(r)} sub={rideMap.driverPhone(r)} size={28} />
        ) : (
          <span className="text-xs text-subtle">Unassigned</span>
        ),
    },
    { key: "route", header: "Route", cell: (r) => <RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact /> },
    { key: "vehicle", header: "Type", cell: (r) => <VehicleTag type={rideMap.vehicleType(r)} /> },
    {
      key: "fare",
      header: "Fare",
      align: "right",
      cell: (r) => (
        <div>
          <p className="tabular font-medium">{money(rideMap.total(r))}</p>
          <p className="text-[11px] capitalize text-subtle">{rideMap.payment(r) ?? ""}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={rideMap.status(r)} /> },
    {
      key: "created",
      header: "Requested",
      cell: (r) => (
        <span className="whitespace-nowrap text-xs text-muted" title={dateTime(rideMap.createdAt(r))}>
          {relativeTime(rideMap.createdAt(r))}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Rides"
        description="Search every trip on the platform. Click a ride to see its timeline and adjust the fare."
        actions={
          <Link href="/reports">
            <Button size="sm" icon={<Download className="size-3.5" />}>
              Export CSV
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              placeholder="Search by passenger or driver phone…"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
            <option value="">All statuses</option>
            {RIDE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-40" aria-label="From date" />
            <span className="text-xs text-subtle">to</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To date" />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              icon={<X className="size-3.5" />}
              onClick={() => {
                setStatus("");
                setFrom("");
                setTo("");
                setPhone("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(r, i) => rideMap.id(r) ?? String(i)}
          onRowClick={(r) => router.push(`/rides/${rideMap.id(r)}`)}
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
