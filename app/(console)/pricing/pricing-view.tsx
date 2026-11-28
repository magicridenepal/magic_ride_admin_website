"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, History, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateTime, money, num, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, CardHeader, Field, Input, Select, Skeleton, Switch } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { VehicleIcon } from "@/components/entities";

const VEHICLES = ["bike", "car"] as const;
type Vehicle = (typeof VEHICLES)[number];

interface Pricing {
  zoneId: string | null;
  baseFare: number;
  perKm: number;
  perMinute: number;
  minimumFare: number;
  cancellationFee: number;
  commissionBps: number;
  surgeMultiplier: number;
}

function readPricing(r: AnyRecord | undefined): Pricing | undefined {
  if (!r) return undefined;
  return {
    zoneId: str(r, "zoneId") ?? null,
    baseFare: num(r, "baseFare") ?? 0,
    perKm: num(r, "perKm") ?? 0,
    perMinute: num(r, "perMinute") ?? 0,
    minimumFare: num(r, "minimumFare") ?? 0,
    cancellationFee: num(r, "cancellationFee") ?? 0,
    commissionBps: num(r, "commissionBps") ?? 1500,
    surgeMultiplier: num(r, "surgeMultiplier") ?? 1,
  };
}

function estimate(p: Pricing, km: number, min: number) {
  const raw = (p.baseFare + p.perKm * km + p.perMinute * min) * p.surgeMultiplier;
  const total = Math.max(p.minimumFare, Math.round(raw));
  const commission = Math.round((total * p.commissionBps) / 10_000);
  return { total, commission, driver: total - commission };
}

/** Rupee-denominated input that stores paisa. */
function MoneyInput({ value, onChange }: { value: number; onChange: (paisa: number) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-subtle">Rs</span>
      <Input
        type="number"
        min={0}
        step="0.01"
        value={value / 100}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value || 0) * 100)))}
        className="pl-8 tabular"
      />
    </div>
  );
}

function EditPricingModal({
  vehicle,
  initial,
  zones,
  onClose,
}: {
  vehicle: Vehicle;
  initial: Pricing;
  zones: AnyRecord[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [p, setP] = useState<Pricing>(initial);
  const set = <K extends keyof Pricing>(k: K, v: Pricing[K]) => setP((prev) => ({ ...prev, [k]: v }));
  const preview = estimate(p, 5, 15);

  const save = useMutation({
    mutationFn: () => api.put(`pricing/${vehicle}`, p),
    onSuccess: () => {
      toast.success(`${vehicle === "bike" ? "Bike" : "Car"} pricing updated`, {
        description: "New rides will use these rates immediately.",
      });
      qc.invalidateQueries({ queryKey: ["pricing"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't save pricing", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={<span className="capitalize">Edit {vehicle} pricing</span>}
      description="Changes create a new pricing version; the previous version stays in history."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>
            Publish pricing
          </Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Base fare">
            <MoneyInput value={p.baseFare} onChange={(v) => set("baseFare", v)} />
          </Field>
          <Field label="Minimum fare">
            <MoneyInput value={p.minimumFare} onChange={(v) => set("minimumFare", v)} />
          </Field>
          <Field label="Per km">
            <MoneyInput value={p.perKm} onChange={(v) => set("perKm", v)} />
          </Field>
          <Field label="Per minute">
            <MoneyInput value={p.perMinute} onChange={(v) => set("perMinute", v)} />
          </Field>
          <Field label="Cancellation fee">
            <MoneyInput value={p.cancellationFee} onChange={(v) => set("cancellationFee", v)} />
          </Field>
          <Field label="Commission (%)" hint="0 – 50%">
            <Input
              type="number"
              min={0}
              max={50}
              step="0.1"
              value={p.commissionBps / 100}
              onChange={(e) => set("commissionBps", Math.min(5000, Math.max(0, Math.round(Number(e.target.value || 0) * 100))))}
            />
          </Field>
          <Field label="Surge multiplier" hint="1.0× – 5.0×" className="col-span-2">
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
          <Field label="Zone" className="col-span-2" hint="Leave as default to apply platform-wide.">
            <Select value={p.zoneId ?? ""} onChange={(e) => set("zoneId", e.target.value || null)}>
              <option value="">Default (all zones)</option>
              {zones.map((z) => (
                <option key={str(z, "id")} value={str(z, "id")}>
                  {str(z, "name") ?? str(z, "id")}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="rounded-xl bg-surface-2 p-4 text-sm">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted">
            <Calculator className="size-3.5" /> Sample: 5 km · 15 min
          </p>
          <p className="tabular text-2xl font-semibold">{money(preview.total)}</p>
          <p className="mt-3 flex justify-between text-xs text-muted">
            Driver earns <span className="tabular text-fg">{money(preview.driver)}</span>
          </p>
          <p className="mt-1 flex justify-between text-xs text-muted">
            Platform <span className="tabular text-fg">{money(preview.commission)}</span>
          </p>
        </div>
      </div>
    </Modal>
  );
}

export function PricingView() {
  const [history, setHistory] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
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
  const current = (v: Vehicle): AnyRecord | undefined => {
    const asMap = q.data && typeof q.data === "object" && !Array.isArray(q.data) ? (q.data as AnyRecord)[v] : undefined;
    if (asMap && typeof asMap === "object" && !Array.isArray(asMap)) return asMap as AnyRecord;
    const forV = rows.filter((r) => str(r, "vehicleType", "vehicle_type") === v);
    return forV.find((r) => r.isActive === true || r.active === true) ?? forV[0];
  };
  const historyRows = rows.length
    ? rows
    : findRows((q.data as AnyRecord | undefined)?.history);

  return (
    <>
      <PageHeader
        title="Pricing"
        description="Fare rules per vehicle type. All amounts are charged in Nepalese rupees."
        actions={
          <label className="flex items-center gap-2 text-sm text-muted">
            <History className="size-4" /> Show history
            <Switch checked={history} onChange={setHistory} label="Show history" />
          </label>
        }
      />

      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </Card>
      ) : (
        <>
          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            {VEHICLES.map((v) => {
              const raw = current(v);
              const p = readPricing(raw);
              const est = p ? estimate(p, km, min) : undefined;
              return (
                <Card key={v}>
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2 capitalize">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                          <VehicleIcon type={v} />
                        </span>
                        {v}
                        {p && p.surgeMultiplier > 1 && <Badge tone="warning">{p.surgeMultiplier}× surge</Badge>}
                      </span>
                    }
                    description={raw ? `Updated ${dateTime(str(raw, "updatedAt", "effectiveFrom", "createdAt"))}` : undefined}
                    actions={
                      <Button size="sm" icon={<Pencil className="size-3.5" />} disabled={q.isLoading} onClick={() => setEditing(v)}>
                        Edit
                      </Button>
                    }
                  />
                  {q.isLoading ? (
                    <div className="p-5">
                      <Skeleton className="h-32 w-full" />
                    </div>
                  ) : p ? (
                    <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                      {(
                        [
                          ["Base", money(p.baseFare)],
                          ["Per km", money(p.perKm)],
                          ["Per min", money(p.perMinute)],
                          ["Minimum", money(p.minimumFare)],
                          ["Cancel fee", money(p.cancellationFee)],
                          ["Commission", `${(p.commissionBps / 100).toFixed(1)}%`],
                          ["Surge", `${p.surgeMultiplier}×`],
                          ["Est. fare", est ? money(est.total) : "—"],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className="bg-surface px-4 py-3">
                          <p className="text-[11px] text-muted">{label}</p>
                          <p className="tabular text-sm font-semibold">{value}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="No pricing configured" description="Set rates before riders can book this vehicle type." action={<Button size="sm" variant="primary" onClick={() => setEditing(v)}>Configure</Button>} />
                  )}
                </Card>
              );
            })}
          </div>

          <Card className="mb-6 p-5">
            <div className="flex flex-wrap items-center gap-6">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Calculator className="size-4 text-primary" /> Fare calculator
              </p>
              <label className="flex items-center gap-2 text-sm text-muted">
                Distance
                <Input type="number" min={0} value={km} onChange={(e) => setKm(Number(e.target.value))} className="w-20" /> km
              </label>
              <label className="flex items-center gap-2 text-sm text-muted">
                Duration
                <Input type="number" min={0} value={min} onChange={(e) => setMin(Number(e.target.value))} className="w-20" /> min
              </label>
              <p className="text-xs text-subtle">The “Est. fare” tile on each card updates live.</p>
            </div>
          </Card>

          {history && (
            <Card>
              <CardHeader title="Pricing history" description="Every published version, newest first." />
              {historyRows.length ? (
                <div className="scroll-thin overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b border-border bg-surface-2/60 text-left text-[11px] uppercase tracking-wide text-subtle">
                        {["Vehicle", "Base", "Per km", "Per min", "Minimum", "Commission", "Surge", "Effective"].map((h) => (
                          <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historyRows.map((r, i) => {
                        const p = readPricing(r)!;
                        return (
                          <tr key={str(r, "id") ?? i} className="tabular border-b border-border last:border-0">
                            <td className="px-4 py-2.5 capitalize">{str(r, "vehicleType") ?? "—"}</td>
                            <td className="px-4 py-2.5">{money(p.baseFare)}</td>
                            <td className="px-4 py-2.5">{money(p.perKm)}</td>
                            <td className="px-4 py-2.5">{money(p.perMinute)}</td>
                            <td className="px-4 py-2.5">{money(p.minimumFare)}</td>
                            <td className="px-4 py-2.5">{(p.commissionBps / 100).toFixed(1)}%</td>
                            <td className="px-4 py-2.5">{p.surgeMultiplier}×</td>
                            <td className="px-4 py-2.5 text-xs text-muted">{dateTime(str(r, "effectiveFrom", "createdAt", "updatedAt"))}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No history" />
              )}
            </Card>
          )}
        </>
      )}

      {editing && (
        <EditPricingModal
          vehicle={editing}
          zones={zones.data ?? []}
          initial={
            readPricing(current(editing)) ?? {
              zoneId: null,
              baseFare: 0,
              perKm: 0,
              perMinute: 0,
              minimumFare: 0,
              cancellationFee: 0,
              commissionBps: 1500,
              surgeMultiplier: 1,
            }
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
