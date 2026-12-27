"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useClientValue, useCursorList, useDebounced } from "@/lib/hooks";
import { dateTime, money, relativeTime } from "@/lib/format";
import { KIND_LABELS, lengthText, ORDER_STATUSES, orderStatus, type Order, type OrderKind } from "@/lib/orders";
import { rideTypeLabel } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { PersonCell, RouteCell } from "@/components/entities";

export function OrdersView() {
  const router = useRouter();
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [phone, setPhone] = useState("");
  const debouncedPhone = useDebounced(phone.trim());
  const list = useCursorList<Order>("orders", { kind, status, phone: debouncedPhone }, { limit: 25, refetchInterval: 20_000 });
  // Shares its cache with the count in the side menu
  const started = useClientValue(() => true, false); // the menu may already have the count while this page is still starting
  const waiting = useQuery({
    queryKey: ["orders-to-confirm"],
    queryFn: async () => (await api.get<{ toConfirm: number }>("orders/summary")).data.toConfirm,
    refetchInterval: 30_000,
  }).data;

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
      header: "Order",
      cell: (o) => (
        <div className="leading-tight">
          <p className="font-medium">{KIND_LABELS[o.kind]}</p>
          <p className="max-w-44 truncate text-xs text-muted">
            {o.kind === "food" ? o.restaurant?.name : o.kind === "rental" ? `${rideTypeLabel(o.vehicleType)}, ${lengthText(o.details)}` : o.details.category}
          </p>
        </div>
      ),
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
      <PageHeader title="Parcel, rental and food orders" description="Everything customers order besides rides. Click an order to see it, call people, or cancel it." />
      {started && !!waiting && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/50 bg-danger-soft px-5 py-3 text-sm">
          <p className="text-danger">
            <span className="font-semibold">{waiting === 1 ? "1 food order is" : `${waiting} food orders are`} waiting for you.</span> Call the restaurant,
            then confirm. Orders not confirmed in 15 minutes are cancelled.
          </p>
          {status !== "PLACED" && (
            <Button size="sm" onClick={() => { setKind(""); setPhone(""); setStatus("PLACED"); }}>
              Show {waiting === 1 ? "it" : "them"}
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
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="w-40" aria-label="Kind of order">
            <option value="">All kinds</option>
            {(Object.keys(KIND_LABELS) as OrderKind[]).map((k) => (
              <option key={k} value={k}>{KIND_LABELS[k]}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-48" aria-label="Order status">
            <option value="">Any status</option>
            <option value="active">Not finished yet</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{orderStatus(s).label}</option>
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
          empty={kind || status || phone ? undefined : <EmptyState title="No orders yet" description="Orders appear here as soon as customers send them from the app." />}
        />
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={list.data?.items.length} loading={list.isFetching} />
      </Card>
    </>
  );
}
