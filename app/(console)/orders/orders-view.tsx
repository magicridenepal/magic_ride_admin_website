"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClientValue, useCursorList, useDebounced } from "@/lib/hooks";
import { dateTime, money, relativeTime } from "@/lib/format";
import { getOrderCounts, lengthText, orderStatus, orderStatuses, type Order, type OrderKind } from "@/lib/orders";
import { rideTypeLabel } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/feedback";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { PersonCell, RouteCell } from "@/components/entities";

const EMPTY: Record<OrderKind, [string, string]> = {
  parcel: ["No parcels yet", "Parcels appear here as soon as customers send them from the app. If someone brings one to your office, press New parcel."],
  rental: ["No rentals with a driver yet", "They appear here as soon as customers book them in the app."],
  food: ["No food orders yet", "Orders appear here as soon as customers send them from the app."],
};

/** Orders of one kind, inside the Parcels, Rentals and Food pages. */
export function OrdersList({ kind }: { kind: OrderKind }) {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [phone, setPhone] = useState("");
  const debouncedPhone = useDebounced(phone.trim());
  const list = useCursorList<Order>("orders", { kind, status, phone: debouncedPhone }, { limit: 25, refetchInterval: 20_000 });
  // Shares its cache with the count in the side menu
  const started = useClientValue(() => true, false); // the menu may already have the count while this page is still starting
  const counts = useQuery({ queryKey: ["orders-to-confirm"], queryFn: getOrderCounts, refetchInterval: 30_000 }).data;
  const waiting = kind === "food" ? counts?.toConfirm : 0;
  const toSend = kind === "parcel" ? counts?.parcelsToSend : 0;

  const columns: Column<Order>[] = [
    {
      key: "placed",
      header: "Ordered",
      cell: (o) => (
        <span className="whitespace-nowrap text-[13px] text-muted" title={dateTime(o.placedAt)}>
          {relativeTime(o.placedAt)}
        </span>
      ),
    },
    {
      key: "what",
      header: kind === "food" ? "Restaurant" : kind === "rental" ? "Vehicle" : "Parcel",
      cell: (o) => {
        const [first, second] =
          kind === "food"
            ? [o.restaurant?.name, `${o.items.reduce((n, i) => n + i.quantity, 0)} dishes`]
            : kind === "rental"
              ? [rideTypeLabel(o.vehicleType), lengthText(o.details)]
              : [`${o.details.category}, ${o.details.size}`, o.office ? `Through ${o.office.name}` : "Driver collects it"];
        return (
          <div className="leading-tight">
            <p className="font-medium">{first}</p>
            <p className="max-w-44 truncate text-xs text-muted">{second}</p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (o) => {
        const s = orderStatus(o.status, o.kind);
        return <Badge tone={s.tone} dot>{s.label}</Badge>;
      },
    },
    { key: "total", header: "Customer pays", align: "right", cell: (o) => <span className="tabular whitespace-nowrap font-medium">{money(o.total.amount)}</span> },
    { key: "customer", header: "Customer", cell: (o) => <PersonCell name={o.customer.fullName ?? undefined} sub={o.customer.phone} size={28} /> },
    {
      key: "driver",
      header: "Driver",
      cell: (o) =>
        o.driver ? <PersonCell name={o.driver.fullName ?? undefined} sub={o.driver.phone ?? undefined} size={28} /> : <span className="text-xs text-subtle">No driver</span>,
    },
    {
      key: "route",
      header: "From and to",
      cell: (o) =>
        o.dropoff ? (
          <RouteCell from={o.pickup.address ?? undefined} to={o.dropoff.address ?? undefined} compact />
        ) : (
          <div className="max-w-[260px] text-[13px] leading-5">
            <p className="truncate">{o.pickup.address}</p>
            {o.startsAt && <p className="text-muted">Starts {dateTime(o.startsAt)}</p>}
          </div>
        ),
    },
  ];

  return (
    <>
      {started && !!waiting && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/50 bg-danger-soft px-5 py-3 text-sm">
          <p className="text-danger">
            <span className="font-semibold">{waiting === 1 ? "1 food order is" : `${waiting} food orders are`} waiting for you.</span> Call the restaurant,
            then confirm. Orders not confirmed in 15 minutes are cancelled.
          </p>
          {status !== "PLACED" && (
            <Button size="sm" onClick={() => { setPhone(""); setStatus("PLACED"); }}>
              Show {waiting === 1 ? "it" : "them"}
            </Button>
          )}
        </div>
      )}
      {started && !!toSend && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/50 bg-danger-soft px-5 py-3 text-sm">
          <p className="text-danger">
            <span className="font-semibold">{toSend === 1 ? "1 parcel is" : `${toSend} parcels are`} in your office.</span> Open {toSend === 1 ? "it" : "each one"} and send it with a driver.
          </p>
          {status !== "AT_OFFICE" && (
            <Button size="sm" onClick={() => { setPhone(""); setStatus("AT_OFFICE"); }}>
              Show {toSend === 1 ? "it" : "them"}
            </Button>
          )}
        </div>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input placeholder="Search by phone number" aria-label="Search by phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="pl-9" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-48" aria-label="Order status">
            <option value="">Any status</option>
            <option value="active">Not finished yet</option>
            {orderStatuses(kind).map((s) => (
              <option key={s} value={s}>{orderStatus(s, kind).label}</option>
            ))}
          </Select>
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(o) => o.id}
          onRowClick={(o) => router.push(`/orders/${o.id}`)}
          empty={status || phone ? undefined : <EmptyState title={EMPTY[kind][0]} description={EMPTY[kind][1]} />}
        />
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={list.data?.items.length} loading={list.isFetching} />
      </Card>
    </>
  );
}
