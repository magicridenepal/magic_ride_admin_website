"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Restaurant } from "@/lib/orders";
import { Button, Field, Input, Switch } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { RupeeInput } from "@/components/ui/rupee-input";
import { MapView } from "@/components/map-view";
import { PhotoField } from "./photo-field";

export function RestaurantForm({ restaurant: r, onClose, onSaved }: { restaurant?: Restaurant; onClose: () => void; onSaved?: (r: Restaurant) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: r?.name ?? "",
    phone: r?.phone ?? "",
    address: r?.address ?? "",
    cuisines: r?.cuisines.join(", ") ?? "",
    opensAt: r?.opensAt ?? "",
    closesAt: r?.closesAt ?? "",
    deliveryFee: r?.deliveryFee.amount ?? (null as number | null),
    deliveryMinutes: r?.deliveryMinutes?.toString() ?? "",
    maxDistanceKm: r?.maxDistanceKm.toString() ?? "",
    photoUrl: r?.photoUrl ?? null,
    isActive: r?.isActive ?? true,
  });
  const [spot, setSpot] = useState(r ? { lat: r.lat, lng: r.lng } : null);
  const [tried, setTried] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const text = (k: "name" | "phone" | "address" | "cuisines" | "opensAt" | "closesAt") => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
  });

  const km = Number(f.maxDistanceKm);
  const min = Number(f.deliveryMinutes);
  const cuisines = f.cuisines.split(",").map((c) => c.trim()).filter(Boolean);
  const errors = {
    name: f.name.trim().length < 2 ? "Enter the name." : undefined,
    phone: !/^\+?[\d\s-]{6,20}$/.test(f.phone.trim()) ? "Enter a phone number we can call." : undefined,
    address: f.address.trim().length < 2 ? "Enter the address." : undefined,
    cuisines: cuisines.length > 6 ? "Use 6 or fewer." : undefined,
    opensAt: !f.opensAt ? "Choose a time." : undefined,
    closesAt: !f.closesAt ? "Choose a time." : undefined,
    deliveryFee: f.deliveryFee == null ? "Enter the charge. Use 0 for free delivery." : undefined,
    maxDistanceKm: !(km > 0 && km <= 50) ? "Enter 1 to 50." : undefined,
    deliveryMinutes: f.deliveryMinutes && !(Number.isInteger(min) && min >= 5 && min <= 180) ? "Enter 5 to 180, or leave empty." : undefined,
    spot: !spot ? "Click the map where the restaurant is." : undefined,
  };
  const shown: Partial<typeof errors> = tried ? errors : {};
  const save = useMutation({
    mutationFn: async () => {
      const body = {
        ...f,
        name: f.name.trim(),
        phone: f.phone.trim(),
        address: f.address.trim(),
        cuisines,
        ...spot,
        deliveryMinutes: f.deliveryMinutes ? min : null,
        maxDistanceKm: km,
      };
      return (await (r ? api.put<Restaurant>(`restaurants/${r.id}`, body) : api.post<Restaurant>("restaurants", body))).data;
    },
    onSuccess: (saved) => {
      toast.success(r ? "Restaurant saved" : "Restaurant added", r ? undefined : { description: "Now add its dishes." });
      qc.setQueryData(["restaurant", saved.id], saved);
      qc.invalidateQueries({ queryKey: ["restaurants"] });
      onClose();
      onSaved?.(saved);
    },
    onError: (e: Error) => toast.error("Not saved", { description: e.message }),
  });
  const submit = () => {
    setTried(true);
    if (!Object.values(errors).some(Boolean)) save.mutate();
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={r ? "Change restaurant" : "Add restaurant"}
      footer={
        <>
          {tried && Object.values(errors).some(Boolean) && <p className="mr-auto self-center text-sm text-danger">Check the red notes above.</p>}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={save.isPending} disabled={uploading} onClick={submit}>{r ? "Save" : "Add restaurant"}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={shown.name}><Input maxLength={80} {...text("name")} /></Field>
        <Field label="Phone" hint="Staff and drivers call this number" error={shown.phone}><Input type="tel" maxLength={20} {...text("phone")} /></Field>
        <Field label="Address" error={shown.address}><Input maxLength={300} {...text("address")} /></Field>
        <Field label="Kind of food" hint="Separate with commas" error={shown.cuisines}><Input placeholder="Nepali, Momo, Pizza" {...text("cuisines")} /></Field>
        <Field label="Opens at" error={shown.opensAt}><Input type="time" {...text("opensAt")} /></Field>
        <Field label="Closes at" hint="Same time as opening means open all day" error={shown.closesAt}><Input type="time" {...text("closesAt")} /></Field>
        <Field label="Delivery charge" hint="What the customer pays on top of the dishes" error={shown.deliveryFee}>
          <RupeeInput value={f.deliveryFee} onChange={(v) => set("deliveryFee", v)} />
        </Field>
        <Field label="Delivers up to (km)" hint="Customers further away can't order" error={shown.maxDistanceKm}>
          <Input inputMode="decimal" value={f.maxDistanceKm} onChange={(e) => set("maxDistanceKm", e.target.value)} />
        </Field>
        <Field label="Usual delivery time in minutes (optional)" error={shown.deliveryMinutes}>
          <Input inputMode="numeric" value={f.deliveryMinutes} onChange={(e) => set("deliveryMinutes", e.target.value)} />
        </Field>
        <PhotoField value={f.photoUrl} onChange={(v) => set("photoUrl", v)} onBusy={setUploading} />
      </div>
      <div className="mt-5">
        <p className="text-[13px] font-medium">Where is it?</p>
        <p className="mb-2 text-xs text-muted">Zoom in and click the exact spot. Drivers are sent there.</p>
        <MapView
          className="h-72"
          markers={spot ? [{ id: "r", ...spot, color: "#c42b2b" }] : []}
          fitKey={r ? r.id : "new"}
          fit={!!r}
          onMapClick={(lat, lng) => setSpot({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })}
        />
        {shown.spot && <p className="mt-1.5 text-xs text-danger">{shown.spot}</p>}
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
        <div>
          <p className="text-sm font-medium">Show in the app</p>
          <p className="text-xs text-muted">Turn off to hide it for a while, for example during a holiday.</p>
        </div>
        <Switch checked={f.isActive} onChange={(v) => set("isActive", v)} label="Show in the app" />
      </div>
    </Modal>
  );
}
