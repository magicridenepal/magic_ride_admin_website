"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ParcelOffice } from "@/lib/orders";
import { Button, Field, Input, Switch } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { MapView } from "@/components/map-view";

export function OfficeForm({ office: o, onClose }: { office?: ParcelOffice; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: o?.name ?? "",
    phone: o?.phone ?? "",
    address: o?.address ?? "",
    opensAt: o?.opensAt ?? "",
    closesAt: o?.closesAt ?? "",
    isActive: o?.isActive ?? true,
  });
  const [spot, setSpot] = useState(o ? { lat: o.lat, lng: o.lng } : null);
  const [tried, setTried] = useState(false);
  const text = (k: "name" | "phone" | "address" | "opensAt" | "closesAt") => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value })),
  });
  const errors = {
    name: f.name.trim().length < 2 ? "Enter the name." : undefined,
    phone: !/^\+?[\d\s-]{6,20}$/.test(f.phone.trim()) ? "Enter a phone number customers can call." : undefined,
    address: f.address.trim().length < 2 ? "Enter the address." : undefined,
    opensAt: !f.opensAt ? "Choose a time." : undefined,
    closesAt: !f.closesAt ? "Choose a time." : undefined,
    spot: !spot ? "Click the map where the office is." : undefined,
  };
  const wrong = Object.values(errors).some(Boolean);
  const shown: Partial<typeof errors> = tried ? errors : {};
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim(), ...spot };
      return o ? api.put(`parcel-offices/${o.id}`, body) : api.post("parcel-offices", body);
    },
    onSuccess: () => {
      toast.success(o ? "Office saved" : "Office added", { description: f.isActive ? "Customers can choose it in the app." : "It is hidden in the app." });
      qc.invalidateQueries({ queryKey: ["parcel-offices"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Not saved", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={o ? "Change office" : "Add office"}
      footer={
        <>
          {tried && wrong && <p className="mr-auto self-center text-sm text-danger">Check the red notes above.</p>}
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (!wrong) save.mutate();
            }}
          >
            {o ? "Save" : "Add office"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" hint="Customers see this in the app" error={shown.name}><Input maxLength={80} {...text("name")} /></Field>
        <Field label="Phone" hint="Customers and drivers call this number" error={shown.phone}><Input type="tel" maxLength={20} {...text("phone")} /></Field>
        <Field label="Opens at" error={shown.opensAt}><Input type="time" {...text("opensAt")} /></Field>
        <Field label="Closes at" hint="Same time as opening means open all day" error={shown.closesAt}><Input type="time" {...text("closesAt")} /></Field>
        <div className="sm:col-span-2">
          <Field label="Address" error={shown.address}><Input maxLength={300} {...text("address")} /></Field>
        </div>
      </div>
      <div className="mt-5">
        <p className="text-[13px] font-medium">Where is it?</p>
        <p className="mb-2 text-xs text-muted">Zoom in and click the exact spot. Customers and drivers are sent there.</p>
        <MapView
          className="h-72"
          markers={spot ? [{ id: "o", ...spot, color: "#c42b2b" }] : []}
          fitKey={o ? o.id : "new"}
          fit={!!o}
          onMapClick={(lat, lng) => setSpot({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })}
        />
        {shown.spot && <p className="mt-1.5 text-xs text-danger">{shown.spot}</p>}
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
        <div>
          <p className="text-sm font-medium">Show in the app</p>
          <p className="text-xs text-muted">Turn off if this office stops taking parcels.</p>
        </div>
        <Switch checked={f.isActive} onChange={(v) => setF((p) => ({ ...p, isActive: v }))} label="Show in the app" />
      </div>
    </Modal>
  );
}
