"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, History, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateTime, money, num, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, CardHeader, Field, Select, Switch } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { NumberInput } from "@/components/ui/number-input";
import { Modal } from "@/components/ui/modal";
import { VehicleIcon } from "@/components/entities";
import { RIDE_TYPES, rideTypeLabel, type RideType } from "@/lib/mappers";

const ABOUT: Record<RideType, string> = {
  bike: "Motorbikes and scooters",
  car: "Every approved car",
  comfort: "Only cars you marked for Comfort on the driver's page",
};

/** One distance band. `uptoKm: null` = no upper limit (must be the last band). perKm in paisa. */
interface Slab {
  uptoKm: number | null;
  perKm: number;
}

interface Pricing {
  zoneId: string | null;
  baseFare: number;
  perKm: number;
  /** Empty = flat perKm for the whole trip; otherwise each km is charged at its band's rate. */
  distanceSlabs: Slab[];
  perMinute: number;
  minimumFare: number;
  cancellationFee: number;
  commissionBps: number;
  /** Fixed paisa the platform keeps per ride, on top of the commission. */
  platformFee: number;
  surgeMultiplier: number;
}

/** Money fields arrive as `{ amount, currency }` (paisa) or a bare number. */
const paisa = (r: AnyRecord, key: string) => num(r, `${key}.amount`, key);

function readPricing(r: AnyRecord | undefined): Pricing | undefined {
  if (!r) return undefined;
  const slabs = Array.isArray(r.distanceSlabs) ? (r.distanceSlabs as AnyRecord[]) : [];
  return {
    zoneId: str(r, "zoneId") ?? null,
    baseFare: paisa(r, "baseFare") ?? 0,
    perKm: paisa(r, "perKm") ?? 0,
    distanceSlabs: slabs.map((s) => ({ uptoKm: num(s, "uptoKm") ?? null, perKm: paisa(s, "perKm") ?? 0 })),
    perMinute: paisa(r, "perMinute") ?? 0,
    minimumFare: paisa(r, "minimumFare") ?? 0,
    cancellationFee: paisa(r, "cancellationFee") ?? 0,
    commissionBps: num(r, "commissionBps") ?? 1500,
    platformFee: paisa(r, "platformFee") ?? 0,
    surgeMultiplier: num(r, "surgeMultiplier") ?? 1,
  };
}

/** Mirrors apps/geo/services.py distance_charge: progressive bands, rest at the last band's rate. */
function distanceCharge(p: Pricing, km: number): number {
  if (!p.distanceSlabs.length) return p.perKm * km;
  let total = 0;
  let prev = 0;
  for (const s of p.distanceSlabs) {
    const end = s.uptoKm === null ? km : Math.min(km, s.uptoKm);
    if (end > prev) {
      total += s.perKm * (end - prev);
      prev = end;
    }
    if (s.uptoKm === null || prev >= km) break;
  }
  if (prev < km) total += p.distanceSlabs[p.distanceSlabs.length - 1].perKm * (km - prev);
  return total;
}

/** Mirrors apps/geo/services.py compute_fare (whole-rupee total, fixed fee + commission). */
function estimate(p: Pricing, km: number, min: number) {
  const subtotal = p.baseFare + Math.round(distanceCharge(p, km)) + Math.round(p.perMinute * min);
  const surge = p.surgeMultiplier > 1 ? Math.round(subtotal * (p.surgeMultiplier - 1)) : 0;
  const total = Math.round(Math.max(p.minimumFare, subtotal + surge) / 100) * 100;
  const commission = Math.min(total, p.platformFee + Math.round((total * p.commissionBps) / 10_000));
  return { total, commission, driver: total - commission };
}

/** Same rules as the backend's _clean_slabs, so mistakes show before publishing. */
function slabProblems(slabs: Slab[]): string | null {
  let prev = 0;
  for (let i = 0; i < slabs.length; i++) {
    const s = slabs[i];
    const last = i === slabs.length - 1;
    if (s.uptoKm === null && !last) return `Range ${i + 1}: only the last range can go on with no end.`;
    if (s.uptoKm !== null) {
      if (last) return "The last range must have no end (it covers every km after the one before).";
      if (!(s.uptoKm > prev)) return `Range ${i + 1}: the end must be more than ${prev} km.`;
      prev = s.uptoKm;
    }
  }
  return null;
}

const slabSummary = (slabs: Slab[]) => {
  let from = 0;
  return slabs.map((s) => {
    const label = s.uptoKm === null ? `${from}+ km` : `${from}–${s.uptoKm} km`;
    from = s.uptoKm ?? from;
    return { label, rate: `${money(s.perKm)}/km` };
  });
};

/** Rupee-denominated input that stores paisa. */
function MoneyInput({ value, onChange }: { value: number; onChange: (paisa: number) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-subtle">Rs</span>
      <NumberInput
        min={0}
        step="0.01"
        value={value / 100}
        onValueChange={(rs) => onChange(Math.max(0, Math.round(rs * 100)))}
        className="pl-8 tabular"
      />
    </div>
  );
}

function EditPricingModal({
  vehicle,
  copiedFrom,
  initial,
  zones,
  onClose,
}: {
  vehicle: RideType;
  /** Set when there is no price yet and the form starts from another type's prices. */
  copiedFrom?: string;
  initial: Pricing;
  zones: AnyRecord[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [p, setP] = useState<Pricing>(initial);
  const set = <K extends keyof Pricing>(k: K, v: Pricing[K]) => setP((prev) => ({ ...prev, [k]: v }));
  const preview = estimate(p, 5, 15);
  const preview15 = estimate(p, 15, 35);
  const slabError = slabProblems(p.distanceSlabs);

  // Government per-km cap from Settings (max_per_km_paisa); the backend refuses rates above it
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data } = await api.get<AnyRecord>("settings");
      return (data?.values ?? data ?? {}) as Record<string, unknown>;
    },
    staleTime: 60_000,
  });
  const caps = (settings.data?.maxPerKmPaisa ?? settings.data?.max_per_km_paisa) as Record<string, number | null> | undefined;
  const capKey = vehicle === "bike" ? "bike" : "car"; // Comfort is a car too
  const cap = typeof caps?.[capKey] === "number" ? (caps[capKey] as number) : null;
  const capMessage = (paisa: number) =>
    cap !== null && paisa > cap
      ? `Above the ${capKey} limit of ${money(cap)}/km. Lower it, or raise "Highest price per km" in App settings.`
      : undefined;
  const perKmError = capMessage(p.perKm);
  const slabCapError = p.distanceSlabs.map((s) => capMessage(s.perKm)).find(Boolean);
  const capError = perKmError ?? slabCapError;
  // With base and minimum both 0, a trip ended near the pickup is billed Rs 0
  const minimumFareError =
    p.minimumFare <= 0 ? "Set a minimum fare above Rs 0, otherwise very short trips are free." : undefined;

  const setSlab = (i: number, patch: Partial<Slab>) =>
    set("distanceSlabs", p.distanceSlabs.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const addSlab = () => {
    const slabs = p.distanceSlabs;
    if (!slabs.length) {
      // Start with two bands: first few km at the current rate, then an open-ended band
      set("distanceSlabs", [{ uptoKm: 5, perKm: p.perKm }, { uptoKm: null, perKm: p.perKm }]);
      return;
    }
    // Split the open-ended last band: give it a limit, add a new open-ended band after it
    const lastLimit = slabs.slice(0, -1).reduce((m, s) => Math.max(m, s.uptoKm ?? 0), 0);
    const last = slabs[slabs.length - 1];
    set("distanceSlabs", [...slabs.slice(0, -1), { ...last, uptoKm: lastLimit + 5 }, { uptoKm: null, perKm: last.perKm }]);
  };
  const removeSlab = (i: number) => {
    const next = p.distanceSlabs.filter((_, j) => j !== i);
    if (next.length === 1) next.length = 0; // a single band is just a flat rate
    else if (next.length) next[next.length - 1] = { ...next[next.length - 1], uptoKm: null };
    set("distanceSlabs", next);
  };

  const save = useMutation({
    // distanceSlabs is always sent: [] switches back to the flat per-km rate
    mutationFn: () => api.put(`pricing/${vehicle}`, p),
    onSuccess: () => {
      toast.success(`${rideTypeLabel(vehicle)} prices saved`, {
        description: "New rides will use these rates immediately.",
      });
      qc.invalidateQueries({ queryKey: ["pricing"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't save prices", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={<span>{copiedFrom ? "Set" : "Edit"} {rideTypeLabel(vehicle)} prices</span>}
      description="New prices apply to new bookings right away. Old prices are kept in the history below."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={save.isPending} disabled={!!slabError || !!capError || !!minimumFareError} onClick={() => save.mutate()}>
            Save prices
          </Button>
        </>
      }
    >
      {copiedFrom && (
        <p className="mb-4 rounded-lg bg-warning-soft px-3 py-2 text-sm">
          These are {copiedFrom}&apos;s prices, to give you a start. Change them, then save. Riders see{" "}
          {rideTypeLabel(vehicle)} as soon as you save.
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Starting price" hint="Added to every ride, before distance and time">
            <MoneyInput value={p.baseFare} onChange={(v) => set("baseFare", v)} />
          </Field>
          <Field label="Lowest ride price" hint="A ride never costs less than this" error={minimumFareError}>
            <MoneyInput value={p.minimumFare} onChange={(v) => set("minimumFare", v)} />
          </Field>
          <Field
            label="Price per km"
            error={perKmError}
            hint={
              p.distanceSlabs.length
                ? "Not used: the long-trip prices below apply instead"
                : cap !== null
                  ? `Charged for every km. Government limit: ${money(cap)}/km`
                  : "Charged for every km travelled"
            }
          >
            <MoneyInput value={p.perKm} onChange={(v) => set("perKm", v)} />
          </Field>
          <Field label="Price per minute" hint="Charged for every minute of the ride (covers traffic and waiting)">
            <MoneyInput value={p.perMinute} onChange={(v) => set("perMinute", v)} />
          </Field>
          <Field label="Cancellation charge" hint="Charged when the rider cancels after the free cancel time">
            <MoneyInput value={p.cancellationFee} onChange={(v) => set("cancellationFee", v)} />
          </Field>
          <Field label="Magic Ride's share (%)" hint="Part of every fare Magic Ride keeps (0–50%). The driver gets the rest">
            <NumberInput
              min={0}
              max={50}
              step="0.1"
              value={p.commissionBps / 100}
              onValueChange={(pct) => set("commissionBps", Math.min(5000, Math.max(0, Math.round(pct * 100))))}
            />
          </Field>
          <Field label="Fixed fee per ride" hint="A flat amount Magic Ride keeps from every ride, on top of its share. Use 0 for none" className="col-span-2">
            <MoneyInput value={p.platformFee} onChange={(v) => set("platformFee", Math.min(100_000, v))} />
          </Field>

          <div className="col-span-2 rounded-lg border border-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Different price for long trips</p>
                <p className="mt-0.5 text-xs text-muted">
                  {p.distanceSlabs.length
                    ? "Each km costs the price of the distance range it falls in. Example: km 1–5 at one price, every km after that at another."
                    : `Off: every km costs ${money(p.perKm)}. Turn on to make long trips cheaper (or dearer) per km.`}
                </p>
              </div>
              <Button size="sm" icon={<Plus className="size-3.5" />} onClick={addSlab} disabled={p.distanceSlabs.length >= 20}>
                {p.distanceSlabs.length ? "Add range" : "Turn on"}
              </Button>
            </div>
            {p.distanceSlabs.length > 0 && (
              <div className="mt-3 space-y-2">
                {p.distanceSlabs.map((s, i) => {
                  const from = i === 0 ? 0 : p.distanceSlabs[i - 1].uptoKm ?? 0;
                  const last = i === p.distanceSlabs.length - 1;
                  return (
                    <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                      {last ? (
                        <p className="text-sm text-muted">After {from} km</p>
                      ) : (
                        <label className="flex items-center gap-2 text-sm text-muted">
                          {from}–
                          <NumberInput
                            min={from}
                            step="0.5"
                            value={s.uptoKm}
                            onValueChange={(km) => setSlab(i, { uptoKm: km })}
                            className="tabular"
                            aria-label={`Range ${i + 1} up to km`}
                          />
                          km
                        </label>
                      )}
                      <div className="flex items-center gap-1.5">
                        <MoneyInput value={s.perKm} onChange={(v) => setSlab(i, { perKm: v })} />
                        <span className="text-xs text-subtle">/km</span>
                      </div>
                      <Button size="sm" variant="ghost" aria-label={`Remove range ${i + 1}`} onClick={() => removeSlab(i)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  );
                })}
                {slabError && <p className="text-xs text-danger">{slabError}</p>}
                {slabCapError && <p className="text-xs text-danger">A band rate is {slabCapError.charAt(0).toLowerCase() + slabCapError.slice(1)}</p>}
              </div>
            )}
            <p className="mt-3 text-[11px] text-subtle">
              Prices per km above the government limit can’t be saved. The limit is set in Settings → Highest price per km.
            </p>
          </div>
          <Field label="Busy-time price boost" hint="1.0× = normal price. 1.5× = 50% more. Raise it in rush hour or bad weather, then set it back to 1.0×" className="col-span-2">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={5}
                step={0.1}
                value={p.surgeMultiplier}
                onChange={(e) => set("surgeMultiplier", Number(e.target.value))}
                className="flex-1 accent-[var(--primary)]"
              />
              <span className="tabular w-12 text-right text-sm font-semibold">{p.surgeMultiplier.toFixed(1)}×</span>
            </div>
          </Field>
          <Field label="Area" className="col-span-2" hint="Keep “All areas” unless this price is only for one city or area">
            <Select value={p.zoneId ?? ""} onChange={(e) => set("zoneId", e.target.value || null)}>
              <option value="">All areas</option>
              {zones.map((z) => (
                <option key={str(z, "id")} value={str(z, "id")}>
                  {str(z, "name") ?? str(z, "id")}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="rounded-lg bg-surface-2 p-4 text-sm">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted">
            <Calculator className="size-3.5" /> Example ride: 5 km, 15 min
          </p>
          <p className="tabular text-2xl font-semibold">{money(preview.total)}</p>
          <p className="mt-3 flex justify-between text-xs text-muted">
            Driver gets <span className="tabular text-fg">{money(preview.driver)}</span>
          </p>
          <p className="mt-1 flex justify-between text-xs text-muted">
            Magic Ride gets <span className="tabular text-fg">{money(preview.commission)}</span>
          </p>
          <div className="mt-4 border-t border-border pt-3">
            <p className="mb-1 text-xs font-medium text-muted">Example ride: 15 km, 35 min</p>
            <p className="tabular text-lg font-semibold">{money(preview15.total)}</p>
            <p className="mt-1 flex justify-between text-xs text-muted">
              Driver gets <span className="tabular text-fg">{money(preview15.driver)}</span>
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function PricingView() {
  const [history, setHistory] = useState(false);
  const [editing, setEditing] = useState<RideType | null>(null);
  const [km, setKm] = useState(5);
  const [min, setMin] = useState(15);

  const q = useQuery({
    queryKey: ["pricing", history],
    queryFn: async () => (await api.get("pricing", { includeHistory: history })).data,
  });
  const zones = useQuery({
    queryKey: ["zones"],
    queryFn: async () => findRows((await api.get("zones")).data),
    retry: false,
  });

  const rows = findRows(q.data);
  // Current pricing: either `{bike: {...}, car: {...}}` or a list with vehicleType (+ isActive / latest first).
  const current = (v: RideType): AnyRecord | undefined => {
    const asMap = q.data && typeof q.data === "object" && !Array.isArray(q.data) ? (q.data as AnyRecord)[v] : undefined;
    if (asMap && typeof asMap === "object" && !Array.isArray(asMap)) return asMap as AnyRecord;
    const forV = rows.filter((r) => str(r, "vehicleType", "vehicle_type") === v);
    return forV.find((r) => r.isActive === true || r.active === true) ?? forV[0];
  };
  // Comfort has no prices at first: start its form from Economy's
  const copyEconomy = editing === "comfort" && !current("comfort") ? readPricing(current("car")) : undefined;
  const historyRows = rows.length
    ? rows
    : findRows((q.data as AnyRecord | undefined)?.history);

  return (
    <>
      <PageHeader
        title="Prices"
        description="What riders pay for Bike, Economy and Comfort. All amounts are in Nepalese rupees (Rs)."
        actions={
          <label className="flex items-center gap-2 text-sm text-muted">
            <History className="size-4" /> Past changes
            <Switch checked={history} onChange={setHistory} label="Show past price changes" />
          </label>
        }
      />

      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
            {RIDE_TYPES.map((v) => {
              const raw = current(v);
              const p = readPricing(raw);
              const est = p ? estimate(p, km, min) : undefined;
              return (
                <Card key={v} className="overflow-hidden">
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2">
                        <VehicleIcon type={v} className="size-5 text-muted" />
                        {rideTypeLabel(v)}
                        {p && p.surgeMultiplier > 1 && <Badge tone="warning">{p.surgeMultiplier}× busy-time price</Badge>}
                      </span>
                    }
                    description={`${ABOUT[v]}${raw ? `. Updated ${dateTime(str(raw, "updatedAt", "effectiveFrom", "createdAt"))}` : ""}`}
                    actions={
                      <Button size="sm" icon={<Pencil className="size-3.5" />} disabled={q.isLoading} onClick={() => setEditing(v)}>
                        Edit
                      </Button>
                    }
                  />
                  {q.isLoading ? (
                    <LogoLoader label="Loading…" />
                  ) : p ? (
                    <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                      {(
                        [
                          ["Starting price", money(p.baseFare)],
                          ["Per km", p.distanceSlabs.length ? "See below" : money(p.perKm)],
                          ["Per minute", money(p.perMinute)],
                          ["Lowest price", money(p.minimumFare)],
                          ["Cancellation", money(p.cancellationFee)],
                          [
                            "Magic Ride share",
                            `${Number((p.commissionBps / 100).toFixed(2))}%${p.platformFee ? ` + ${money(p.platformFee)}` : ""}`,
                          ],
                          ["Busy-time price", p.surgeMultiplier > 1 ? `${p.surgeMultiplier} times normal` : "Normal"],
                          [`Example: ${km} km, ${min} min`, est ? money(est.total) : "—"],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className="bg-surface px-4 py-3">
                          <p className="text-[11px] text-muted">{label}</p>
                          <p className="tabular text-sm font-semibold">{value}</p>
                        </div>
                      ))}
                      {p.distanceSlabs.length > 0 && (
                        <div className="col-span-2 flex flex-wrap gap-x-5 gap-y-1 bg-surface px-4 py-3 sm:col-span-4">
                          <p className="w-full text-[11px] text-muted">Price per km</p>
                          {slabSummary(p.distanceSlabs).map((s) => (
                            <p key={s.label} className="tabular text-sm">
                              <span className="text-muted">{s.label}</span> <span className="font-semibold">{s.rate}</span>
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyState title="No prices set yet" description={`Riders don't see ${rideTypeLabel(v)} in the app until you set its prices.`} action={<Button size="sm" variant="primary" onClick={() => setEditing(v)}>Set prices</Button>} />
                  )}
                </Card>
              );
            })}
          </div>

          <Card className="mb-6 p-5">
            <div className="flex flex-wrap items-center gap-6">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Calculator className="size-4 text-primary" /> Try a ride
              </p>
              <label className="flex items-center gap-2 text-sm text-muted">
                Distance
                <NumberInput min={0} value={km} onValueChange={setKm} className="w-20" /> km
              </label>
              <label className="flex items-center gap-2 text-sm text-muted">
                Duration
                <NumberInput min={0} value={min} onValueChange={setMin} className="w-20" /> min
              </label>
              <p className="text-xs text-subtle">The “Example” price on each card changes to match.</p>
            </div>
          </Card>

          {history && (
            <Card>
              <CardHeader title="Price history" description="Every saved price change, newest first." />
              {historyRows.length ? (
                <div className="scroll-thin overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b border-border bg-surface-2/60 text-left text-[13px] font-medium text-muted">
                        {["Ride type", "Starting price", "Per km", "Per minute", "Lowest price", "Magic Ride share", "Busy-time boost", "Used from"].map((h) => (
                          <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historyRows.map((r, i) => {
                        const p = readPricing(r)!;
                        return (
                          <tr key={str(r, "id") ?? i} className="tabular border-b border-border last:border-0">
                            <td className="px-4 py-2.5">{rideTypeLabel(str(r, "vehicleType") ?? "—")}</td>
                            <td className="px-4 py-2.5">{money(p.baseFare)}</td>
                            <td className="px-4 py-2.5" title={slabSummary(p.distanceSlabs).map((s) => `${s.label}: ${s.rate}`).join("\n") || undefined}>
                              {p.distanceSlabs.length ? `${p.distanceSlabs.length} bands` : money(p.perKm)}
                            </td>
                            <td className="px-4 py-2.5">{money(p.perMinute)}</td>
                            <td className="px-4 py-2.5">{money(p.minimumFare)}</td>
                            <td className="px-4 py-2.5">
                              {(p.commissionBps / 100).toFixed(1)}%{p.platformFee ? ` + ${money(p.platformFee)}` : ""}
                            </td>
                            <td className="px-4 py-2.5">{p.surgeMultiplier}×</td>
                            <td className="px-4 py-2.5 text-xs text-muted">{dateTime(str(r, "effectiveFrom", "createdAt", "updatedAt"))}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No changes yet" />
              )}
            </Card>
          )}
        </>
      )}

      {editing && (
        <EditPricingModal
          vehicle={editing}
          zones={zones.data ?? []}
          copiedFrom={copyEconomy ? rideTypeLabel("car") : undefined}
          initial={
            readPricing(current(editing)) ?? copyEconomy ?? {
              zoneId: null,
              baseFare: 0,
              perKm: 0,
              distanceSlabs: [],
              perMinute: 0,
              minimumFare: 0,
              cancellationFee: 0,
              commissionBps: 1500,
              platformFee: 0,
              surgeMultiplier: 1,
            }
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
