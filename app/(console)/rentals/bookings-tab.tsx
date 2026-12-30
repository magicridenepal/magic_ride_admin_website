"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { dateTime, money, relativeTime } from "@/lib/format";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { BOOKING_STATUS, lengthText, type RentalBooking } from "@/lib/rentals";
import { PersonCell } from "@/components/entities";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { KeyValue } from "@/components/ui/details";
import { EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { Badge, Button, Card, Field, Input, Select } from "@/components/ui/primitives";
import { NewBooking } from "./new-booking";

function StatusBadge({ b }: { b: RentalBooking }) {
  const [label, tone] = b.isLate ? (["Late to return", "danger"] as const) : (BOOKING_STATUS[b.status] ?? [b.status, "neutral"]);
  return <Badge tone={tone} dot>{label}</Badge>;
}

const NEXT: Record<string, { action: string; label: string; done: string; help: string }> = {
  REQUESTED: { action: "confirm", label: "Confirm booking", done: "Booking confirmed", help: "Call the customer if you need to, then confirm. They get the address and phone number." },
  CONFIRMED: { action: "hand-over", label: "Customer has taken it", done: "Marked as taken", help: "Check their papers, take the payment and the deposit, then hand it over." },
  ACTIVE: { action: "return", label: "It is returned", done: "Marked as returned", help: "Check that everything is fine, then give the deposit back." },
};

export function BookingModal({ booking, onClose }: { booking: RentalBooking; onClose: () => void }) {
  const qc = useQueryClient();
  const [b, setB] = useState(booking);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const next = NEXT[b.status];
  const act = useMutation({
    mutationFn: async (v: { action: string; done: string; body?: object }) => (await api.post<RentalBooking>(`rental-bookings/${b.id}/${v.action}`, v.body)).data,
    onSuccess: (saved, v) => {
      toast.success(v.done);
      setB(saved);
      setCancelling(false);
    },
    onError: (e: Error) => toast.error("Not changed", { description: e.message }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["list", "rental-bookings"] });
      qc.invalidateQueries({ queryKey: ["rental-summary"] });
      qc.invalidateQueries({ queryKey: ["rental-items"] });
    },
  });
  const canCancel = b.status === "REQUESTED" || b.status === "CONFIRMED";
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={<span className="flex flex-wrap items-center gap-3">{b.item.name} <StatusBadge b={b} /></span>}
      footer={
        cancelling ? (
          <>
            <Button onClick={() => setCancelling(false)}>Go back</Button>
            <Button variant="danger" loading={act.isPending} disabled={reason.trim().length < 3} onClick={() => act.mutate({ action: "cancel", done: "Booking cancelled", body: { reason: reason.trim() } })}>
              Cancel this booking
            </Button>
          </>
        ) : (
          <>
            {canCancel && <Button variant="ghost" className="mr-auto" onClick={() => setCancelling(true)}>Cancel booking</Button>}
            <Button onClick={onClose}>Close</Button>
            {next && <Button variant="primary" loading={act.isPending} onClick={() => act.mutate(next)}>{next.label}</Button>}
          </>
        )
      }
    >
      {cancelling ? (
        <Field label="Why?" hint="The customer reads this"><Input autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      ) : (
        <>
          {next && <p className="mb-5 rounded-lg bg-surface-2 px-4 py-3 text-sm">{next.help}</p>}
          <KeyValue
            items={[
              ["Customer", b.customer.fullName ?? "No name"],
              ["Customer's phone", <a key="p" href={`tel:${b.customer.phone}`} className="text-primary hover:underline">{b.customer.phone}</a>],
              ["From", dateTime(b.startsAt)],
              ["Until", dateTime(b.endsAt)],
              ["Length", lengthText(b.length, b.unit)],
              ["Customer pays", money(b.total.amount)],
              ["Deposit, given back later", b.deposit.amount ? money(b.deposit.amount) : "None"],
              ["Customer must bring", b.item.type.bringNote ?? "Nothing"],
              ["Where it is", b.item.place.address],
              ...(b.owner
                ? ([
                    ["Belongs to", `${b.owner.name}, ${b.owner.phone}`],
                    ["Owner gets", b.owner.gets ? money(b.owner.gets.amount) : "Agree with the owner"],
                  ] as [string, string][])
                : []),
              ["Note from the customer", b.note ?? "None"],
              ...(b.cancelledAt ? ([["Closed", dateTime(b.cancelledAt)], ["Reason", b.cancelReason ?? "None given"]] as [string, string][]) : []),
              ...(b.returnedAt ? ([["Returned", dateTime(b.returnedAt)]] as [string, string][]) : []),
            ]}
          />
        </>
      )}
    </Modal>
  );
}

export function BookingsTab({ late }: { late: number }) {
  const [status, setStatus] = useState("active");
  const [phone, setPhone] = useState("");
  const [open, setOpen] = useState<RentalBooking | null>(null);
  const [adding, setAdding] = useState(false);
  const list = useCursorList<RentalBooking>("rental-bookings", { status, phone: useDebounced(phone.trim()) }, { limit: 25, refetchInterval: 20_000 });
  const columns: Column<RentalBooking>[] = [
    { key: "created", header: "Asked", cell: (b) => <span className="whitespace-nowrap text-[13px] text-muted" title={dateTime(b.createdAt)}>{relativeTime(b.createdAt)}</span> },
    {
      key: "item",
      header: "What",
      cell: (b) => (
        <div className="leading-tight">
          <p className="font-medium">{b.item.name}</p>
          <p className="text-xs text-muted">{b.item.type.name}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (b) => <StatusBadge b={b} /> },
    { key: "customer", header: "Customer", cell: (b) => <PersonCell name={b.customer.fullName ?? undefined} sub={b.customer.phone} size={28} /> },
    {
      key: "when",
      header: "When",
      cell: (b) => (
        <div className="whitespace-nowrap text-[13px] leading-5">
          <p>{dateTime(b.startsAt)}</p>
          <p className="text-muted">{lengthText(b.length, b.unit)}</p>
        </div>
      ),
    },
    { key: "total", header: "Customer pays", align: "right", cell: (b) => <span className="tabular whitespace-nowrap font-medium">{money(b.total.amount)}</span> },
  ];
  return (
    <>
      {late > 0 && (
        <p className="mb-4 rounded-lg border border-danger/50 bg-danger-soft px-5 py-3 text-sm text-danger">
          {late === 1 ? "1 rental is" : `${late} rentals are`} late to return. Call the customer.
        </p>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Input placeholder="Search by phone number" aria-label="Search by phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full sm:w-72" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-52" aria-label="Status">
            <option value="active">Not finished yet</option>
            <option value="">All bookings</option>
            {Object.entries(BOOKING_STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </Select>
          <Button variant="primary" className="ml-auto" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>New booking</Button>
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(b) => b.id}
          onRowClick={setOpen}
          empty={phone || status !== "active" ? undefined : <EmptyState title="No open bookings" description="Bookings appear here as soon as customers send them from the app. If someone comes to your office, press New booking." />}
        />
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={list.data?.items.length} loading={list.isFetching} />
      </Card>
      {adding && (
        <NewBooking
          onClose={() => setAdding(false)}
          onSaved={(b) => {
            setAdding(false);
            setOpen(b);
          }}
        />
      )}
      {open && <BookingModal booking={open} onClose={() => setOpen(null)} />}
    </>
  );
}
