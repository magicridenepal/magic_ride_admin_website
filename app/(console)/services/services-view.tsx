"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAdminMe, useClientValue } from "@/lib/hooks";
import { KIND_LABELS, type OrderKind } from "@/lib/orders";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Field, Switch } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { RupeeInput } from "@/components/ui/rupee-input";
import { NumberInput } from "@/components/ui/number-input";

type Prices = Record<string, Record<string, number | null | undefined> | null | undefined>;
interface Service {
  kind: OrderKind;
  isOpen: boolean;
  prices: Prices;
  commissionBps: number;
}

const TABLES: Record<OrderKind, { rows: [string, string, string][]; columns: [string, string][] }> = {
  parcel: {
    rows: [
      ["small", "Small", "Fits in a backpack"],
      ["medium", "Medium", "A box for a bike"],
      ["large", "Large", "Needs a car"],
    ],
    columns: [
      ["base", "Starting price"],
      ["perKm", "Price per km"],
    ],
  },
  rental: {
    rows: [
      ["bike", "Bike", "With a driver"],
      ["car", "Economy", "Everyday car"],
      ["comfort", "Comfort", "Cars marked Comfort"],
    ],
    columns: [
      ["hour", "Price per hour"],
      ["day", "Price per day"],
    ],
  },
  food: { rows: [], columns: [] },
};
const ABOUT: Record<OrderKind, string> = {
  parcel: "The customer pays the starting price plus the price per km. Leave a size empty if you don't offer it.",
  rental: "A vehicle with a driver, from 2 to 12 hours or 1 to 14 days. Leave a price empty if you don't offer it.",
  food: "Dish prices and delivery charges are set for each restaurant.",
};

function ServiceCard({ service, canEdit }: { service: Service; canEdit: boolean }) {
  const qc = useQueryClient();
  const { kind } = service;
  const [isOpen, setOpen] = useState(service.isOpen);
  const [prices, setPrices] = useState<Prices>(service.prices);
  const [share, setShare] = useState(service.commissionBps);
  const table = TABLES[kind];
  const set = (row: string, col: string, v: number | null) => setPrices((p) => ({ ...p, [row]: { ...p[row], [col]: v } }));

  // A parcel size needs both prices, otherwise short or long trips would be nearly free
  const half = kind === "parcel" ? table.rows.find(([r]) => !prices[r]?.base !== (prices[r]?.perKm == null)) : undefined;
  const none = kind !== "food" && !table.rows.some(([r]) => table.columns.some(([c]) => prices[r]?.[c]));
  const problem = half ? `${half[1]}: fill in both prices, or leave both empty.` : isOpen && none ? "Set at least one price before opening." : null;
  const changed = isOpen !== service.isOpen || share !== service.commissionBps || JSON.stringify(tidy(prices)) !== JSON.stringify(tidy(service.prices));

  function tidy(p: Prices) {
    return table.rows.map(([r]) => table.columns.map(([c]) => p[r]?.[c] ?? null));
  }
  const save = useMutation({
    mutationFn: () => {
      const rows = table.rows.map(([r]) => [r, Object.fromEntries(table.columns.map(([c]) => [c, prices[r]?.[c] ?? null]))] as const);
      const filled = rows.map(([r, v]) => [r, Object.values(v).some((x) => x != null) ? v : null]);
      return api.put(`services/${kind}`, { isOpen, prices: Object.fromEntries(filled), commissionBps: share });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["services"] });
      toast.success(`${KIND_LABELS[kind]} saved`, { description: isOpen ? "Customers can order it in the app now." : "It is closed: customers see that it opens soon." });
    },
    onError: (e: Error) => toast.error(`${KIND_LABELS[kind]} not saved`, { description: e.message }),
  });

  return (
    <Card>
      <CardHeader
        title={KIND_LABELS[kind]}
        description={ABOUT[kind]}
        actions={
          <>
            <span className="text-[13px] text-muted">{isOpen ? "Open to customers" : "Closed"}</span>
            <Switch checked={isOpen} onChange={setOpen} label={`${KIND_LABELS[kind]} open to customers`} disabled={!canEdit} />
          </>
        }
      />
      <div className="space-y-5 p-5">
        {table.rows.length > 0 ? (
          <div className="grid max-w-2xl grid-cols-[minmax(84px,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] items-center gap-x-4 gap-y-3">
            <span />
            {table.columns.map(([c, label]) => (
              <span key={c} className="text-[13px] font-medium text-muted">{label}</span>
            ))}
            {table.rows.map(([r, label, text]) => [
              <div key={r} className="text-sm leading-tight">
                <p className="font-medium">{label}</p>
                <p className="hidden text-xs text-muted sm:block">{text}</p>
              </div>,
              ...table.columns.map(([c, column]) => (
                <RupeeInput key={r + c} value={prices[r]?.[c]} onChange={(v) => set(r, c, v)} disabled={!canEdit} aria-label={`${label}, ${column.toLowerCase()}`} />
              )),
            ])}
          </div>
        ) : (
          <p className="text-sm">
            <Link href="/restaurants" className="font-medium text-primary hover:underline">Go to Food</Link> to add places, dishes and delivery charges.
          </p>
        )}
        <Field
          label="Magic Ride's share (%)"
          hint={kind === "food" ? "Taken from the delivery charge only, not from the dishes. The driver keeps the rest." : "Part of the price Magic Ride keeps (0 to 50%). The driver gets the rest."}
          className="max-w-sm"
        >
          <NumberInput min={0} max={50} step="0.1" disabled={!canEdit} value={share / 100} onValueChange={(v) => setShare(Math.min(5000, Math.max(0, Math.round(v * 100))))} />
        </Field>
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {canEdit && (
          <Button variant="primary" loading={save.isPending} disabled={!changed || !!problem} onClick={() => save.mutate()}>
            Save {KIND_LABELS[kind].toLowerCase()}
          </Button>
        )}
      </div>
    </Card>
  );
}

export function ServicesView() {
  const me = useAdminMe();
  const started = useClientValue(() => true, false); // the menu may already know the role while this page is still starting
  const q = useQuery({ queryKey: ["services"], queryFn: async () => (await api.get<Service[]>("services")).data });
  const canEdit = me.data?.role === "super_admin";
  return (
    <>
      <PageHeader
        title="Prices and opening"
        description={canEdit || !me.data || !started ? "Set what customers pay for parcels, rentals and food, then open the service. New prices apply to new orders right away." : "Only a super admin can change these."}
      />
      {q.error && !q.data ? (
        <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>
      ) : !q.data ? (
        <LogoLoader label="Loading prices…" fullPage />
      ) : (
        <div className="space-y-6">
          {q.data.map((s) => (
            <ServiceCard key={s.kind} service={s} canEdit={canEdit} />
          ))}
        </div>
      )}
    </>
  );
}
