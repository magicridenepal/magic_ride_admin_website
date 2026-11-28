"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleDollarSign, Clock, Route as RouteIcon, Star } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateTime, humanize, isMoneyKey, money, num, pick, str } from "@/lib/format";
import { km, minutes, rideMap } from "@/lib/mappers";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Field, Input, StatusBadge, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { stripLeadingZeros } from "@/components/ui/number-input";
import { AutoFields, IdChip, KeyValue, RawJson } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { PersonCell, RouteCell, VehicleTag } from "@/components/entities";
import { MapView, type MapMarker } from "@/components/map-view";

function Timeline({ ride }: { ride: AnyRecord }) {
  const events = pick<AnyRecord[]>(ride, "events", "timeline", "statusHistory", "history");
  const stamps: [string, string][] = Array.isArray(events)
    ? events.map((e) => [
        str(e, "status", "type", "event", "name") ?? "event",
        str(e, "at", "createdAt", "timestamp", "ts") ?? "",
      ])
    : (
        [
          ["Requested", str(ride, "createdAt", "requestedAt")],
          ["Accepted", str(ride, "acceptedAt")],
          ["Driver arrived", str(ride, "arrivedAt")],
          ["Trip started", str(ride, "startedAt")],
          ["Completed", str(ride, "completedAt")],
          ["Cancelled", str(ride, "cancelledAt")],
        ] as [string, string | undefined][]
      ).filter((x): x is [string, string] => Boolean(x[1]));

  if (!stamps.length) return <p className="text-sm text-muted">No timeline events recorded.</p>;
  return (
    <ol className="relative space-y-5 border-l border-border pl-5">
      {stamps.map(([label, at], i) => (
        <li key={`${label}-${i}`} className="relative">
          <span className="absolute -left-[26px] top-1 size-3 rounded-full border-2 border-surface bg-primary" />
          <p className="text-sm font-medium capitalize">{label.replace(/_/g, " ")}</p>
          <p className="text-xs text-muted">{dateTime(at)}</p>
        </li>
      ))}
    </ol>
  );
}

function FareBreakdown({ ride }: { ride: AnyRecord }) {
  const fare = pick<AnyRecord>(ride, "fare", "fareBreakdown", "pricing");
  const source = fare && typeof fare === "object" ? fare : ride;
  const rows = Object.entries(source).filter(([k, v]) => typeof v === "number" && isMoneyKey(k)) as [string, number][];
  const total = rideMap.total(ride);
  return (
    <div className="space-y-2.5">
      {rows
        .filter(([k]) => !/^(total|finalTotal|fareTotal|totalFare)$/i.test(k))
        .map(([k, v]) => (
          <div key={k} className="flex justify-between text-sm">
            <span className="text-muted">{humanize(k)}</span>
            <span className="tabular">{money(v)}</span>
          </div>
        ))}
      <div className="flex justify-between border-t border-border pt-2.5 text-base font-semibold">
        <span>Total</span>
        <span className="tabular">{money(total)}</span>
      </div>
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
      toast.success("Fare adjusted", { description: `New total ${money(paisa)}` });
      qc.invalidateQueries({ queryKey: ["ride", id] });
      qc.invalidateQueries({ queryKey: ["list", "rides"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't adjust fare", { description: e.message }),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adjust fare"
      description="The change is recorded in the audit log with your reason."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Save new fare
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
        <Field label="New total (Rs)" hint="Enter rupees; stored as paisa.">
          <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(stripLeadingZeros(e.target.value))} />
        </Field>
        <Field label="Reason" hint="Minimum 3 characters. Visible to finance and in the audit log.">
          <Textarea
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Route deviation reported by passenger, refunding detour"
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
    ...(pickup ? [{ id: "p", ...pickup, color: "#12805c", tooltip: "Pickup" }] : []),
    ...(dest ? [{ id: "d", ...dest, color: "#c8293a", tooltip: "Destination" }] : []),
  ];
  const rating = ride ? num(ride, "rating.score", "passengerRating", "driverRating", "rating") : undefined;

  return (
    <>
      <Link href="/rides" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Back to rides
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            Ride details {ride && <StatusBadge status={rideMap.status(ride)} />}
          </span>
        }
        description={ride ? <IdChip id={rideMap.id(ride)} /> : undefined}
        actions={
          ride && (
            <Button variant="primary" icon={<CircleDollarSign className="size-4" />} onClick={() => setAdjusting(true)}>
              Adjust fare
            </Button>
          )
        }
      />

      {!ride ? (
        <LogoLoader label="Loading ride…" fullPage />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="overflow-hidden">
              {markers.length > 0 && (
                <MapView
                  markers={markers}
                  line={pickup && dest ? [[pickup.lat, pickup.lng], [dest.lat, dest.lng]] : undefined}
                  className="h-72 rounded-none"
                />
              )}
              <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto]">
                <RouteCell from={rideMap.pickup(ride)} to={rideMap.destination(ride)} />
                <div className="flex gap-6 text-sm">
                  <div>
                    <p className="flex items-center gap-1 text-xs text-muted">
                      <RouteIcon className="size-3" /> Distance
                    </p>
                    <p className="font-medium">{km(rideMap.distanceM(ride))}</p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-xs text-muted">
                      <Clock className="size-3" /> Duration
                    </p>
                    <p className="font-medium">{minutes(rideMap.durationS(ride))}</p>
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid gap-6 sm:grid-cols-2">
              <Card>
                <CardHeader title="Passenger" />
                <div className="p-5">
                  <PersonCell name={rideMap.passengerName(ride)} sub={rideMap.passengerPhone(ride)} size={40} />
                </div>
              </Card>
              <Card>
                <CardHeader
                  title="Driver"
                  actions={
                    rideMap.driverId(ride) && (
                      <Link href={`/drivers/${rideMap.driverId(ride)}`} className="text-xs font-medium text-primary hover:underline">
                        Profile
                      </Link>
                    )
                  }
                />
                <div className="p-5">
                  {rideMap.driverName(ride) || rideMap.driverPhone(ride) ? (
                    <PersonCell name={rideMap.driverName(ride)} sub={rideMap.driverPhone(ride)} size={40} />
                  ) : (
                    <p className="text-sm text-muted">No driver assigned</p>
                  )}
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader title="Trip information" />
              <div className="space-y-5 p-5">
                <KeyValue
                  columns={3}
                  items={[
                    ["Vehicle type", <VehicleTag key="v" type={rideMap.vehicleType(ride)} />],
                    ["Payment method", <span key="p" className="capitalize">{rideMap.payment(ride) ?? "—"}</span>],
                    ["Payment status", <StatusBadge key="ps" status={rideMap.paymentStatus(ride)} />],
                    ["Requested at", dateTime(rideMap.createdAt(ride))],
                    ["Trip code", str(ride, "tripCode") ?? "—"],
                    [
                      "Rating",
                      rating !== undefined ? (
                        <span key="r" className="inline-flex items-center gap-1">
                          <Star className="size-3.5 fill-warning text-warning" /> {rating}
                        </span>
                      ) : (
                        "—"
                      ),
                    ],
                  ]}
                />
                {(str(ride, "cancelReason", "cancellation.reasonCode", "cancelReasonCode") || str(ride, "note")) && (
                  <div className="rounded-lg bg-surface-2 p-3 text-sm">
                    {str(ride, "cancelReason", "cancellation.reasonCode", "cancelReasonCode") && (
                      <p>
                        <span className="text-muted">Cancellation: </span>
                        {str(ride, "cancelReason", "cancellation.reasonCode", "cancelReasonCode")}
                      </p>
                    )}
                    {str(ride, "note") && (
                      <p>
                        <span className="text-muted">Passenger note: </span>
                        {str(ride, "note")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>
            <RawJson data={ride} />
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader title="Fare" />
              <div className="p-5">
                <FareBreakdown ride={ride} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Timeline" />
              <div className="p-5 pl-7">
                <Timeline ride={ride} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Other fields" />
              <div className="p-5">
                <AutoFields
                  data={ride}
                  columns={1}
                  exclude={["id", "status", "vehicleType", "paymentMethod", "createdAt", "tripCode", "note"]}
                />
              </div>
            </Card>
          </div>
        </div>
      )}

      {ride && adjusting && <AdjustFareModal ride={ride} open={adjusting} onClose={() => setAdjusting(false)} />}
    </>
  );
}
