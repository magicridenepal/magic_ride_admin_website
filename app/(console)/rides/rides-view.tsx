"use client";

import { Download, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { dateTime, relativeTime } from "@/lib/format";
import { rideMap, RIDE_STATUSES } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/feedback";
import { Button, Card, Input, Select, StatusBadge, statusLabel } from "@/components/ui/primitives";
import { PersonCell, RidePrice, RouteCell, VehicleTag } from "@/components/entities";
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
    {
      key: "created",
      header: "Booked",
      cell: (r) => (
        <span className="whitespace-nowrap text-[13px] text-muted" title={dateTime(rideMap.createdAt(r))}>
          {relativeTime(rideMap.createdAt(r))}
        </span>
      ),
    },
    {
      key: "passenger",
      header: "Rider",
      cell: (r) => <PersonCell name={rideMap.passengerName(r)} sub={rideMap.passengerPhone(r)} size={28} />,
    },
    {
      key: "driver",
      header: "Driver",
      cell: (r) =>
        rideMap.driverName(r) || rideMap.driverPhone(r) ? (
          <PersonCell name={rideMap.driverName(r)} sub={rideMap.driverPhone(r)} size={28} />
        ) : (
          <span className="text-xs text-subtle">No driver</span>
        ),
    },
    { key: "route", header: "From and to", cell: (r) => <RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact /> },
    { key: "vehicle", header: "Vehicle", cell: (r) => <VehicleTag type={rideMap.vehicleType(r)} /> },
    {
      key: "fare",
      header: "Price",
      align: "right",
      cell: (r) => (
        <div className="leading-tight">
          <RidePrice ride={r} />
          <p className="text-xs capitalize text-muted">{rideMap.payment(r) ?? ""}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={rideMap.status(r)} /> },
  ];

  return (
    <>
      <PageHeader
        title="Rides"
        description="Every ride ever booked. Click a ride to see what happened step by step, or to change its price."
        actions={
          <Link href="/reports">
            <Button size="sm" icon={<Download className="size-3.5" />}>
              Download for Excel
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              placeholder="Search by rider or driver phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44" aria-label="Ride status">
            <option value="">Any status</option>
            {RIDE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-36" aria-label="From date" />
            <span className="text-[13px] text-muted">to</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-36" aria-label="To date" />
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
              Clear filters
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
