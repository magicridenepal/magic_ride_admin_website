"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateTime, humanize, money, num, pick, str } from "@/lib/format";
import { cancelReason, km, minutes, rideMap, rideTypeLabel } from "@/lib/mappers";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Avatar, Button, Card, CardHeader, cx, Field, Input, StatusBadge, statusLabel, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { stripLeadingZeros } from "@/components/ui/number-input";
import { IdChip, RawJson } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { RouteCell } from "@/components/entities";
import { MapView, type MapMarker } from "@/components/map-view";

const EVENT_WORDS: Record<string, string> = {
  requested: "Rider asked for a ride",
  searching: "Looking for a driver",
  accepted: "Driver accepted",
  driver_arriving: "Driver on the way to pickup",
  arrived: "Driver reached the pickup point",
  in_progress: "Trip started",
  completed: "Trip completed",
  cancelled_by_passenger: "Rider cancelled",
  cancelled_by_driver: "Driver cancelled",
  no_driver_found: "No driver was found",
  expired: "Request ran out of time",
};

const eventWords = (status: string) => EVENT_WORDS[status.toLowerCase()] ?? statusLabel(status);

function Timeline({ ride }: { ride: AnyRecord }) {
  const events = pick<AnyRecord[]>(ride, "timeline");
  const steps: { label: string; at: string; staff: boolean }[] =
    Array.isArray(events) && events.length
      ? events.map((e) => ({
          label: eventWords(str(e, "to", "status") ?? "Updated"),
          at: str(e, "at", "createdAt") ?? "",
          staff: str(e, "actorType") === "admin",
        }))
      : [
          ["requested", str(ride, "createdAt", "requestedAt")],
          ["accepted", str(ride, "acceptedAt")],
          ["arrived", str(ride, "arrivedAt")],
          ["in_progress", str(ride, "startedAt")],
          ["completed", str(ride, "completedAt")],
          [rideMap.status(ride) ?? "cancelled", str(ride, "cancelledAt")],
        ]
          .filter((x): x is [string, string] => Boolean(x[1]))
          .map(([status, at]) => ({ label: eventWords(status), at, staff: false }));

  if (!steps.length) return <p className="text-sm text-muted">No steps recorded for this ride.</p>;
  return (
    <ol>
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
          {i < steps.length - 1 && <span className="absolute left-[3.5px] top-3 h-full w-px bg-border-strong" aria-hidden />}
          <span
            className={cx(
              "relative mt-1.5 size-2 shrink-0 rounded-full",
              i === steps.length - 1 ? "bg-primary" : "bg-border-strong",
            )}
          />
          <div>
            <p className="text-sm">
              {s.label}
              {s.staff && <span className="text-muted"> (by staff)</span>}
            </p>
            <p className="tabular text-xs text-muted">{dateTime(s.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const FARE_WORDS: Record<string, string> = {
  base: "Starting price",
  distance: "Distance",
  time: "Time",
  surge: "Busy-time extra",
  minimumAdjustment: "Added to reach the lowest price",
  bargain: "Changed by the rider when booking",
  platformFee: "Platform fee",
  adjustment: "Changed by staff",
};

function Row({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4", strong ? "text-base font-semibold" : "text-sm")}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="tabular text-right">{children}</dd>
    </div>
  );
}

function Price({ ride }: { ride: AnyRecord }) {
  const fare = pick<AnyRecord>(ride, "fare");
  const parts = Object.entries(fare && typeof fare === "object" ? fare : {}).filter(
    (e): e is [string, number] => typeof e[1] === "number" && e[1] !== 0 && e[0] in FARE_WORDS,
  );
  const total = rideMap.total(ride);
  const share = num(ride, "commission.amount");
  const cancelFee = num(ride, "cancellationFee.amount");
  const paid = rideMap.paymentStatus(ride);
  return (
    <dl className="space-y-2.5">
      {total === undefined ? (
        <>
          <Row label="Price shown when booking" strong>
            {money(rideMap.estimate(ride))}
          </Row>
          <p className="text-[13px] text-muted">There is no final price because this ride has not been completed.</p>
        </>
      ) : (
        <>
          {parts.map(([k, v]) => (
            <Row key={k} label={FARE_WORDS[k]}>
              {money(v)}
            </Row>
          ))}
          <div className="border-t border-border pt-2.5">
            <Row label="Rider pays" strong>
              {money(total)}
            </Row>
          </div>
          {!!share && <Row label="Magic Ride's share of this">{money(share)}</Row>}
        </>
      )}
      {!!cancelFee && <Row label="Cancellation charge">{money(cancelFee)}</Row>}
      <Row label="Payment">
        <span className="capitalize">{rideMap.payment(ride) ?? "—"}</span>
        {paid && (total !== undefined || !/pending/i.test(paid)) && `, ${/pending/i.test(paid) ? "not paid yet" : statusLabel(paid).toLowerCase()}`}
      </Row>
    </dl>
  );
}

function Person({ role, name, phone, avatar, href, score, extra }: {
  role: string;
  name?: string;
  phone?: string;
  avatar?: string;
  href?: string;
  score?: AnyRecord;
  extra?: ReactNode;
}) {
  const comment = str(score, "comment");
  return (
    <div className="min-w-0 p-5">
      <p className="mb-2.5 text-[13px] text-muted">{role}</p>
      <div className="flex items-center gap-3">
        <Avatar name={name} src={avatar} size={40} />
        <div className="min-w-0">
          <p className="truncate font-medium">
            {href ? (
              <Link href={href} className="hover:text-primary hover:underline">
                {name ?? "No name given"}
              </Link>
            ) : (
              name ?? "No name given"
            )}
          </p>
          {phone && (
            <a href={`tel:${phone}`} className="tabular text-sm text-primary hover:underline">
              {phone}
            </a>
          )}
        </div>
      </div>
      {extra && <p className="mt-3 text-sm text-muted">{extra}</p>}
      {score && (
        <p className="mt-3 text-sm text-muted">
          Gave <span className="font-medium text-fg">{num(score, "score")} out of 5</span> stars
          {comment && <>: “{comment}”</>}
        </p>
      )}
    </div>
  );
}

function AdjustFareModal({ ride, open, onClose }: { ride: AnyRecord; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const id = rideMap.id(ride)!;
  const current = rideMap.total(ride);
  const [amount, setAmount] = useState(current !== undefined ? String(current / 100) : "");
  const [reason, setReason] = useState("");

  const paisa = Math.round(Number(amount) * 100);
  const valid = amount !== "" && Number.isFinite(paisa) && paisa >= 0 && reason.trim().length >= 3;

  const mutation = useMutation({
    mutationFn: () => api.post(`rides/${id}/adjust-fare`, { newTotal: paisa, reason: reason.trim() }),
    onSuccess: () => {
      toast.success("Price changed", { description: `New total ${money(paisa)}` });
      qc.invalidateQueries({ queryKey: ["ride", id] });
      qc.invalidateQueries({ queryKey: ["list", "rides"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't change the price", { description: e.message }),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change ride price"
      description="Use this for refunds or mistakes. Your name and reason are saved in the activity log."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Save new price
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-surface-2 px-4 py-3 text-sm">
          Current total: <span className="tabular font-semibold">{money(current)}</span>
          {valid && current !== undefined && (
            <span className={paisa < current ? "ml-2 text-success" : "ml-2 text-warning"}>
              → {money(paisa)} ({paisa < current ? "−" : "+"}
              {money(Math.abs(paisa - current))})
            </span>
          )}
        </div>
        <Field label="New price (Rs)" hint="The full amount the rider pays, in rupees.">
          <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(stripLeadingZeros(e.target.value))} />
        </Field>
        <Field label="Why are you changing it?" hint="Super admins can see this in the activity log.">
          <Textarea
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: driver took a longer road, refunding the extra"
          />
        </Field>
      </div>
    </Modal>
  );
}

export function RideDetailView() {
  const { id } = useParams<{ id: string }>();
  const [adjusting, setAdjusting] = useState(false);
  const q = useQuery({
    queryKey: ["ride", id],
    queryFn: async () => {
      const { data } = await api.get<AnyRecord>(`rides/${id}`);
      return ((data as AnyRecord)?.ride as AnyRecord) ?? data;
    },
  });

  if (q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );

  const ride = q.data;
  const pickup = ride ? rideMap.pickupLatLng(ride) : undefined;
  const dest = ride ? rideMap.destinationLatLng(ride) : undefined;
  const markers: MapMarker[] = [
    ...(pickup ? [{ id: "p", ...pickup, color: "#17784f", tooltip: "Pickup" }] : []),
    ...(dest ? [{ id: "d", ...dest, color: "#c42b2b", tooltip: "Drop-off" }] : []),
  ];
  const driven = (pick<AnyRecord[]>(ride, "route") ?? [])
    .map((p) => [num(p, "lat"), num(p, "lng")])
    .filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined);
  const ratings = pick<AnyRecord[]>(ride, "ratings") ?? [];
  const scoreBy = (id: string | undefined) => ratings.find((r) => id && str(r, "raterId") === id);
  const sos = pick<AnyRecord[]>(ride, "sos") ?? [];
  const issues = pick<AnyRecord[]>(ride, "issues") ?? [];
  const offers = pick<AnyRecord[]>(ride, "offers") ?? [];
  const hasDriver = ride && (rideMap.driverName(ride) || rideMap.driverPhone(ride));
  const why = cancelReason(ride);

  return (
    <>
      <Link href="/rides" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg md:hidden">
        <ArrowLeft className="size-4" /> All rides
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {ride ? `Ride on ${dateTime(rideMap.createdAt(ride))}` : "Ride"} {ride && <StatusBadge status={rideMap.status(ride)} />}
          </span>
        }
        description={ride ? <span className="flex items-center gap-1.5">Ride number <IdChip id={rideMap.id(ride)} /></span> : undefined}
        actions={ride && rideMap.total(ride) !== undefined && <Button onClick={() => setAdjusting(true)}>Change price</Button>}
      />

      {!ride ? (
        <LogoLoader label="Loading ride…" fullPage />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {sos.length > 0 && (
              <Link href="/sos" className="block rounded-lg border border-danger/50 bg-danger-soft px-5 py-3 text-sm text-danger hover:underline">
                SOS was pressed on this ride{sos.some((s) => str(s, "status") !== "resolved") ? " and still needs action. Open SOS alerts" : ". It has been solved"}
              </Link>
            )}
            <Card className="overflow-hidden">
              {markers.length > 0 && (
                <MapView
                  markers={markers}
                  line={driven.length > 1 ? driven : pickup && dest ? [[pickup.lat, pickup.lng], [dest.lat, dest.lng]] : undefined}
                  className="h-72 rounded-none"
                />
              )}
              <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
                <RouteCell from={rideMap.pickup(ride)} to={rideMap.destination(ride)} />
                <dl className="flex gap-8 text-sm">
                  <div>
                    <dt className="text-[13px] text-muted">Distance</dt>
                    <dd className="font-medium">{km(rideMap.distanceM(ride))}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-muted">Trip time</dt>
                    <dd className="font-medium">{minutes(rideMap.durationS(ride))}</dd>
                  </div>
                  <div>
                    <dt className="text-[13px] text-muted">Vehicle</dt>
                    <dd className="font-medium">{rideTypeLabel(rideMap.vehicleType(ride) ?? "—")}</dd>
                  </div>
                </dl>
              </div>
              {(why || str(ride, "note")) && (
                <dl className="space-y-1 border-t border-border px-5 py-3.5 text-sm">
                  {why && (
                    <div>
                      <dt className="inline text-muted">Why it was cancelled: </dt>
                      <dd className="inline">{why}</dd>
                    </div>
                  )}
                  {str(ride, "note") && (
                    <div>
                      <dt className="inline text-muted">Note from the rider: </dt>
                      <dd className="inline">{str(ride, "note")}</dd>
                    </div>
                  )}
                </dl>
              )}
            </Card>

            <Card className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <Person
                role="Rider"
                name={rideMap.passengerName(ride)}
                phone={rideMap.passengerPhone(ride)}
                avatar={str(ride, "passenger.photoUrl")}
                score={scoreBy(rideMap.passengerId(ride))}
                extra={
                  str(ride, "rider.name", "rider.phone") &&
                  `Booked for someone else: ${[str(ride, "rider.name"), str(ride, "rider.phone")].filter(Boolean).join(", ")}`
                }
              />
              {hasDriver ? (
                <Person
                  role="Driver"
                  name={rideMap.driverName(ride)}
                  phone={rideMap.driverPhone(ride)}
                  avatar={str(ride, "driver.photoUrl")}
                  href={rideMap.driverId(ride) && `/drivers/${rideMap.driverId(ride)}`}
                  score={scoreBy(rideMap.driverId(ride))}
                  extra={
                    str(ride, "vehicle.plateNumber") &&
                    [
                      [str(ride, "vehicle.color"), str(ride, "vehicle.make"), str(ride, "vehicle.model")].filter(Boolean).join(" "),
                      str(ride, "vehicle.plateNumber"),
                    ]
                      .filter(Boolean)
                      .join(", ")
                  }
                />
              ) : (
                <div className="p-5">
                  <p className="mb-2.5 text-[13px] text-muted">Driver</p>
                  <p className="text-sm">No driver took this ride{offers.length > 0 && `. ${offers.length} ${offers.length === 1 ? "driver was" : "drivers were"} asked`}.</p>
                </div>
              )}
            </Card>

            {issues.length > 0 && (
              <Card>
                <CardHeader title="Complaints about this ride" />
                <ul className="divide-y divide-border">
                  {issues.map((x, i) => (
                    <li key={str(x, "id") ?? i} className="flex items-start justify-between gap-4 px-5 py-3">
                      <div className="min-w-0 text-sm">
                        <p className="font-medium">{humanize(str(x, "category") ?? "Complaint")}</p>
                        <p className="text-muted">{str(x, "description") ?? "No description written"}</p>
                      </div>
                      <StatusBadge status={str(x, "status")} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <RawJson data={ride} />
          </div>

          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader title="Price" />
              <div className="p-5">
                <Price ride={ride} />
              </div>
            </Card>
            <Card>
              <CardHeader title="What happened" />
              <div className="p-5">
                <Timeline ride={ride} />
              </div>
            </Card>
          </div>
        </div>
      )}

      {ride && adjusting && <AdjustFareModal ride={ride} open={adjusting} onClose={() => setAdjusting(false)} />}
    </>
  );
}
