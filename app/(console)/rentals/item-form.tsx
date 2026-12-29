"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { RentalItem, RentalType } from "@/lib/rentals";
import { isMobile } from "@/components/customer-fields";
import { MapView } from "@/components/map-view";
import { Modal } from "@/components/ui/modal";
import { Button, Field, Input, Select, Switch, Textarea } from "@/components/ui/primitives";
import { RupeeInput } from "@/components/ui/rupee-input";
import { PhotosField } from "./photos-field";

export function ItemForm({ item: i, types, onClose }: { item?: RentalItem; types: RentalType[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    typeId: i?.type.id ?? (types.length === 1 ? types[0].id : ""),
    name: i?.name ?? "",
    description: i?.description ?? "",
    phone: i?.phone ?? "",
    address: i?.address ?? "",
    priceHour: i?.prices.hour?.amount ?? (null as number | null),
    priceDay: i?.prices.day?.amount ?? (null as number | null),
    priceMonth: i?.prices.month?.amount ?? (null as number | null),
    deposit: i?.deposit.amount || (null as number | null),
    quantity: String(i?.quantity ?? 1),
    photoUrls: i?.photoUrls ?? [],
    isActive: i?.isActive ?? true,
    ownerName: i?.owner?.name ?? "",
    ownerPhone: i?.owner?.phone ?? "",
    ownerPercent: i?.owner?.percent == null ? "" : String(i.owner.percent),
  });
  const [hasOwner, setHasOwner] = useState(!!i?.owner);
  const [spot, setSpot] = useState(i ? { lat: i.lat, lng: i.lng } : null);
  const [tried, setTried] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const quantity = Number(f.quantity);

  const errors = {
    typeId: !f.typeId ? "Choose a type." : undefined,
    name: f.name.trim().length < 2 ? "Enter the name." : undefined,
    phone: !/^\+?[\d\s-]{6,20}$/.test(f.phone.trim()) ? "Enter a phone number customers can call." : undefined,
    address: f.address.trim().length < 2 ? "Enter the address." : undefined,
    price: !f.priceHour && !f.priceDay && !f.priceMonth ? "Enter at least one price." : undefined,
    quantity: !(Number.isInteger(quantity) && quantity >= 1 && quantity <= 500) ? "Enter 1 to 500." : undefined,
    spot: !spot ? "Click the map where it is." : undefined,
    ownerName: hasOwner && f.ownerName.trim().length < 2 ? "Enter the owner's name." : undefined,
    ownerPhone: hasOwner && !isMobile(f.ownerPhone) ? "Enter a 10-digit mobile number." : undefined,
    ownerPercent: hasOwner && f.ownerPercent !== "" && Number(f.ownerPercent) > 100 ? "Enter 0 to 100." : undefined,
  };
  const bad = Object.values(errors).some(Boolean);
  const shown: Partial<typeof errors> = tried ? errors : {};

  const done = (message: string) => {
    toast.success(message);
    qc.invalidateQueries({ queryKey: ["rental-items"] });
    qc.invalidateQueries({ queryKey: ["rental-types"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...f,
        ...spot,
        name: f.name.trim(),
        description: f.description.trim() || null,
        phone: f.phone.trim(),
        address: f.address.trim(),
        priceHour: f.priceHour || null,
        priceDay: f.priceDay || null,
        priceMonth: f.priceMonth || null,
        deposit: f.deposit ?? 0,
        quantity,
        ownerName: hasOwner ? f.ownerName.trim() : null,
        ownerPhone: hasOwner ? f.ownerPhone.trim() : null,
        ownerPercent: hasOwner && f.ownerPercent !== "" ? Number(f.ownerPercent) : null,
      };
      return i ? api.put(`rental-items/${i.id}`, body) : api.post("rental-items", body);
    },
    onSuccess: () => done(i ? "Saved" : "Added"),
    onError: (e: Error) => toast.error("Not saved", { description: e.message }),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`rental-items/${i!.id}`),
    onSuccess: () => done("Deleted"),
    onError: (e: Error) => toast.error("Not deleted", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={i ? `Change ${i.name}` : "Add something to rent"}
      footer={
        <>
          {i &&
            (removing ? (
              <Button variant="danger" className="mr-auto" loading={remove.isPending} onClick={() => remove.mutate()}>Yes, delete it</Button>
            ) : (
              <Button variant="ghost" className="mr-auto" onClick={() => setRemoving(true)}>Delete</Button>
            ))}
          {tried && bad && <p className="self-center text-sm text-danger">Check the red notes above.</p>}
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            disabled={uploading}
            onClick={() => {
              setTried(true);
              if (!bad) save.mutate();
            }}
          >
            {i ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" error={shown.typeId}>
          <Select value={f.typeId} onChange={(e) => set("typeId", e.target.value)}>
            <option value="">Choose</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Name" hint="For example Hero Sprint cycle, or Double room" error={shown.name}>
          <Input maxLength={80} value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <Textarea maxLength={1000} value={f.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
      </div>

      <p className="mt-5 text-[13px] font-medium">Prices</p>
      <p className="mb-2 text-xs text-muted">Leave one empty if you don&apos;t rent it out that way. A month is 30 days.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Per hour"><RupeeInput value={f.priceHour} onChange={(v) => set("priceHour", v)} /></Field>
        <Field label="Per day"><RupeeInput value={f.priceDay} onChange={(v) => set("priceDay", v)} /></Field>
        <Field label="Per month"><RupeeInput value={f.priceMonth} onChange={(v) => set("priceMonth", v)} /></Field>
      </div>
      {shown.price && <p className="mt-1.5 text-xs text-danger">{shown.price}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Deposit (optional)" hint="You give this back when it is returned">
          <RupeeInput value={f.deposit} onChange={(v) => set("deposit", v)} />
        </Field>
        <Field label="How many do you have?" hint="Customers can't book more than this at the same time" error={shown.quantity}>
          <Input inputMode="numeric" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} />
        </Field>
        <Field label="Phone" hint="Customers see it after you confirm" error={shown.phone}>
          <Input type="tel" maxLength={20} value={f.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label="Address" error={shown.address}>
          <Input maxLength={300} value={f.address} onChange={(e) => set("address", e.target.value)} />
        </Field>
      </div>

      <div className="mt-5 rounded-lg border border-border px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">It belongs to someone else</p>
            <p className="text-xs text-muted">Turn on if a person gave it to you to rent out. Customers don&apos;t see this.</p>
          </div>
          <Switch checked={hasOwner} onChange={setHasOwner} label="It belongs to someone else" />
        </div>
        {hasOwner && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Owner's name" error={shown.ownerName}>
              <Input maxLength={80} value={f.ownerName} onChange={(e) => set("ownerName", e.target.value)} />
            </Field>
            <Field label="Owner's mobile" error={shown.ownerPhone}>
              <Input type="tel" maxLength={20} value={f.ownerPhone} onChange={(e) => set("ownerPhone", e.target.value)} />
            </Field>
            <Field label="Owner's share in % (optional)" hint="75 means Rs 75 of every Rs 100 rent" error={shown.ownerPercent}>
              <Input inputMode="numeric" maxLength={3} value={f.ownerPercent} onChange={(e) => set("ownerPercent", e.target.value.replace(/\D/g, ""))} />
            </Field>
          </div>
        )}
      </div>

      <div className="mt-5"><PhotosField value={f.photoUrls} onChange={(v) => set("photoUrls", v)} onBusy={setUploading} /></div>

      <div className="mt-5">
        <p className="text-[13px] font-medium">Where is it?</p>
        <p className="mb-2 text-xs text-muted">Zoom in and click the exact spot. Customers go there.</p>
        <MapView
          className="h-72"
          markers={spot ? [{ id: "i", ...spot, color: "#c42b2b" }] : []}
          fitKey={i ? i.id : "new"}
          fit={!!i}
          onMapClick={(lat, lng) => setSpot({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })}
        />
        {shown.spot && <p className="mt-1.5 text-xs text-danger">{shown.spot}</p>}
      </div>

      <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
        <div>
          <p className="text-sm font-medium">Show in the app</p>
          <p className="text-xs text-muted">Turn off while it is being repaired or not for rent. Bookings you already have stay.</p>
        </div>
        <Switch checked={f.isActive} onChange={(v) => set("isActive", v)} label="Show in the app" />
      </div>
    </Modal>
  );
}
