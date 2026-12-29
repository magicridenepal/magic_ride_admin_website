"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Phone } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { isActiveOrder, KIND_LABELS, KIND_PAGES, lengthText, orderStatus, type Order } from "@/lib/orders";
import { km, rideTypeLabel } from "@/lib/mappers";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, CardHeader, cx, Field, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { IdChip, KeyValue } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { MapView, type MapMarker } from "@/components/map-view";

const ACTOR: Record<string, string> = { customer: "customer", driver: "driver", admin: "staff", system: "automatic" };

/** What each step means, in plain words. */
function stepText(o: Order, step: NonNullable<Order["timeline"]>[number]) {
  if (step.to === "AT_OFFICE") return step.from === "OPEN" ? "No driver took it, still in our office" : step.from ? "We received the parcel" : "The customer handed it in at our office";
  if (step.to === "OPEN" && step.from === "AT_OFFICE") return "Sent, looking for a driver";
  if (step.to === "OPEN") return step.from === "ACCEPTED" ? "Driver gave the job back" : step.from === "PLACED" ? "Restaurant confirmed" : "Ordered, looking for a driver";
  if (step.to === "PLACED") return "Ordered";
  if (step.to === "IN_PROGRESS") return o.kind === "rental" ? "Rental started" : "Driver picked it up";
  if (step.to === "COMPLETED") return o.kind === "rental" ? "Rental finished" : "Delivered";
  return orderStatus(step.to, o.kind).label;
}

function Person({ role, name, phone, children }: { role: string; name?: string | null; phone?: string | null; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 py-4">
      <div className="min-w-0 text-sm">
        <p className="text-[13px] text-muted">{role}</p>
        <p className="font-medium">{name || "No name given"}</p>
        {phone && <p className="tabular text-muted">{phone}</p>}
        {children}
      </div>
      {phone && (
        <a
          href={`tel:${phone}`}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border-strong/70 px-2.5 text-[13px] font-medium hover:bg-surface-2"
        >
          <Phone className="size-3.5" /> Call
        </a>
      )}
    </div>
  );
}

function MoneyRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4", strong ? "font-semibold" : "text-sm")}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="tabular">{money(value)}</dd>
    </div>
  );
}

function CancelModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: (o: Order) => void }) {
  const [reason, setReason] = useState("");
  const cancel = useMutation({
    mutationFn: async () => (await api.post<Order>(`orders/${order.id}/cancel`, { reason: reason.trim() })).data,
    onSuccess: (o) => {
      toast.success("Order cancelled", { description: "We told the customer." });
      onDone(o);
      onClose();
    },
    onError: (e: Error) => toast.error("Not cancelled", { description: e.message }),
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Cancel this order?"
      description={
        order.office && order.status !== "PLACED"
          ? "The customer is told right away. Give the parcel back, and their money if they paid."
          : order.driver
            ? "The customer and the driver are told right away."
            : "The customer is told right away."
      }
      footer={
        <>
          <Button onClick={onClose}>Keep order</Button>
          <Button variant="danger" loading={cancel.isPending} disabled={reason.trim().length < 3} onClick={() => cancel.mutate()}>
            Cancel order
          </Button>
        </>
      }
    >
      <Field label="Why?" hint="The customer sees these words in the app.">
        <Textarea maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={order.kind === "food" ? "For example: the restaurant is closed today" : "For example: we can't send this kind of item"} />
      </Field>
    </Modal>
  );
}

export function OrderDetailView() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const q = useQuery({
    queryKey: ["order", id],
    queryFn: async () => (await api.get<Order>(`orders/${id}`)).data,
    refetchInterval: (query) => (query.state.data && !isActiveOrder(query.state.data.status) ? false : 15_000),
  });
  const update = (o: Order) => {
    qc.setQueryData(["order", id], o);
    qc.invalidateQueries({ queryKey: ["list", "orders"] });
    qc.invalidateQueries({ queryKey: ["orders-to-confirm"] });
  };
  const confirm = useMutation({
    mutationFn: async () => (await api.post<Order>(`orders/${id}/confirm`)).data,
    onSuccess: (o) => {
      toast.success("Order confirmed", { description: "We are now looking for a driver." });
      update(o);
    },
    onError: (e: Error) => {
      toast.error("Not confirmed", { description: e.message });
      void q.refetch();
    },
  });

  const step = useMutation({
    mutationFn: async (action: "receive" | "send") => (await api.post<Order>(`orders/${id}/${action}`)).data,
    onSuccess: (o, action) => {
      toast.success(action === "receive" ? "Parcel received" : "Looking for a driver", {
        description: action === "receive" ? "We told the customer. Send it when you are ready." : "Drivers near your office see it now.",
      });
      update(o);
    },
    onError: (e: Error) => {
      toast.error("Not saved", { description: e.message });
      void q.refetch();
    },
  });

  if (q.error && !q.data) return <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>;
  const o = q.data;
  if (!o) return <LogoLoader label="Loading order…" fullPage />;

  const status = orderStatus(o.status, o.kind);
  const markers: MapMarker[] = [
    { id: "p", lat: o.pickup.lat, lng: o.pickup.lng, color: "#17784f", tooltip: o.kind === "food" ? "Restaurant" : o.office ? "Our office" : "Pick-up" },
    ...(o.dropoff ? [{ id: "d", lat: o.dropoff.lat, lng: o.dropoff.lng, color: "#c42b2b", tooltip: "Delivery" }] : []),
  ];
  const facts: [string, ReactNode][] = [[o.kind === "rental" ? "Meet at" : o.office ? "Our office" : "Pick up from", o.pickup.address]];
  if (o.dropoff) facts.push(["Deliver to", o.dropoff.address]);
  if (o.details.directions) facts.push(["Directions", o.details.directions]);
  if (o.kind === "rental") facts.push(["Vehicle", rideTypeLabel(o.vehicleType)], ["Length", lengthText(o.details)], ["Starts", dateTime(o.startsAt)], ["Ends", dateTime(o.endsAt)]);
  if (o.kind === "parcel") facts.push(["Sending", `${o.details.category}, ${o.details.size}${o.details.fragile ? ", can break easily" : ""}`], ["Who pays", o.details.payer === "receiver" ? "The receiver, at delivery" : o.office ? "The sender, at our office" : "The sender, at pick-up"]);
  if (o.distanceMeters) facts.push(["Distance", km(o.distanceMeters)]);
  if (o.code) facts.push(o.kind === "parcel" ? ["Delivery code", `${o.code}. The receiver tells it to the driver.`] : ["Customer's code", o.code]);
  if (o.note) facts.push(["Customer's note", o.note]);
  if (o.cancelReason) facts.push(["Why it was cancelled", o.cancelReason]);

  return (
    <>
      <Link href={KIND_PAGES[o.kind].href} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {KIND_PAGES[o.kind].label}
      </Link>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{KIND_LABELS[o.kind]} order <Badge tone={status.tone} dot>{status.label}</Badge></span>}
        description={<span className="flex flex-wrap items-center gap-1.5">Ordered {dateTime(o.placedAt)}. Order number <IdChip id={o.id} /></span>}
        actions={isActiveOrder(o.status) && <Button onClick={() => setCancelling(true)}>Cancel order</Button>}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {o.office && (o.status === "PLACED" || o.status === "AT_OFFICE") && (
            <Card className="border-danger/50">
              <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[17px] font-semibold">{o.status === "PLACED" ? `The customer brings this to ${o.office.name}` : "Ready to send"}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {o.status === "AT_OFFICE"
                      ? "Press Send and we look for a driver near your office. The driver collects it from you and takes it to the receiver."
                      : o.details.payer === "receiver"
                        ? "When you have it, check it and press We have it. The receiver pays at delivery, so don't take money now."
                        : `When you have it, check it, take ${money(o.total.amount)} in cash and press We have it.`}
                  </p>
                  {o.status === "AT_OFFICE" && o.code && (
                    <p className="mt-3 text-sm">
                      Delivery code <span className="tabular mx-1 text-lg font-semibold">{o.code}</span> The sender gives it to the receiver, not to the driver.
                    </p>
                  )}
                </div>
                {o.status === "PLACED" ? (
                  <Button variant="success" loading={step.isPending} onClick={() => step.mutate("receive")}>We have it</Button>
                ) : (
                  <Button variant="success" loading={step.isPending} onClick={() => step.mutate("send")}>Send with a driver</Button>
                )}
              </div>
            </Card>
          )}
          {o.status === "PLACED" && o.kind === "food" && (
            <Card className="border-danger/50">
              <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[17px] font-semibold">Call {o.restaurant?.name} now</h2>
                  <p className="mt-1 text-sm text-muted">
                    Read them the dishes below and ask if they can make them. If yes, press Confirm and we find a driver. If no, cancel the order and say why.
                  </p>
                  {o.restaurant?.phone && (
                    <a href={`tel:${o.restaurant.phone}`} className="tabular mt-2 inline-flex items-center gap-2 text-lg font-semibold text-primary">
                      <Phone className="size-4" /> {o.restaurant.phone}
                    </a>
                  )}
                </div>
                <Button variant="success" loading={confirm.isPending} onClick={() => confirm.mutate()}>Confirm order</Button>
              </div>
            </Card>
          )}
          {o.items.length > 0 && (
            <Card>
              <CardHeader title="Dishes" />
              <ul className="divide-y divide-border">
                {o.items.map((i, n) => (
                  <li key={n} className="flex justify-between gap-4 px-5 py-3 text-sm">
                    <span><span className="tabular font-semibold">{i.quantity} ×</span> {i.name}</span>
                    <span className="tabular">{money(i.price.amount * i.quantity)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="overflow-hidden">
            <MapView markers={markers} className="h-64 rounded-none" />
            <div className="p-5"><KeyValue items={facts} /></div>
          </Card>
        </div>
        <div className="min-w-0 space-y-6">
          <Card className="divide-y divide-border">
            <Person role={o.kind === "parcel" ? "Sender" : "Customer"} name={o.customer.fullName} phone={o.customer.phone} />
            {o.receiver && <Person role="Receiver" name={o.receiver.name} phone={o.receiver.phone} />}
            {o.restaurant && <Person role="Restaurant" name={o.restaurant.name} phone={o.restaurant.phone} />}
            {o.driver ? (
              <Person role="Driver" name={o.driver.fullName} phone={o.driver.phone}>
                {o.vehicle && <p className="text-muted">{[o.vehicle.color, o.vehicle.make, o.vehicle.model, o.vehicle.plateNumber].filter(Boolean).join(" ")}</p>}
                <Link href={`/drivers/${o.driver.id}`} className="text-primary hover:underline">Open driver</Link>
              </Person>
            ) : (
              <p className="px-5 py-4 text-sm text-muted">No driver yet</p>
            )}
          </Card>
          <Card>
            <CardHeader title="Price" />
            <dl className="space-y-2.5 p-5">
              {o.kind === "food" && <MoneyRow label="Dishes (driver pays the restaurant)" value={o.goodsTotal.amount} />}
              {o.kind === "food" && <MoneyRow label="Delivery" value={o.price.amount} />}
              <MoneyRow label={o.kind === "parcel" && o.details.payer === "receiver" ? "Receiver pays in cash" : "Customer pays in cash"} value={o.total.amount} strong />
              <div className="space-y-2.5 border-t border-border pt-2.5">
                <MoneyRow label="Magic Ride's share" value={o.commission.amount} />
                <MoneyRow label="Driver earns" value={o.earnings.amount} />
              </div>
            </dl>
          </Card>
          <Card>
            <CardHeader title="What happened" />
            <ol className="space-y-3 p-5">
              {o.timeline?.map((s, i) => (
                <li key={i}>
                  <p className="text-sm">{stepText(o, s)}{s.actorType in ACTOR && i > 0 && <span className="text-muted"> ({ACTOR[s.actorType]})</span>}</p>
                  <p className="tabular text-xs text-muted">{dateTime(s.at)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
      {cancelling && <CancelModal order={o} onClose={() => setCancelling(false)} onDone={update} />}
    </>
  );
}
