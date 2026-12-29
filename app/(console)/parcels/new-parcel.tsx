"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { km } from "@/lib/mappers";
import { useRequestKey } from "@/lib/hooks";
import type { Amount, Order, ParcelOffice } from "@/lib/orders";
import { CustomerFields, isMobile } from "@/components/customer-fields";
import { PlaceField, type PickedPlace } from "@/components/place-field";
import { ErrorState } from "@/components/ui/feedback";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Modal } from "@/components/ui/modal";
import { Button, Field, Input, Select, Switch } from "@/components/ui/primitives";

// The same choices as in the app
const KINDS = ["Documents", "Clothes", "Food", "Electronics", "Gift", "Other"];
const SIZES = [
  { value: "small", label: "Small, fits in a backpack" },
  { value: "medium", label: "Medium, a box you can carry on a bike" },
  { value: "large", label: "Large, needs a car" },
] as const;
type Size = (typeof SIZES)[number]["value"];

const Heading = ({ children }: { children: string }) => <h3 className="mb-3 mt-6 text-sm font-semibold first:mt-0">{children}</h3>;

/** For a customer who brings a parcel to the office without using the app. */
export function NewParcel({ onClose, onNeedOffice }: { onClose: () => void; onNeedOffice: () => void }) {
  const offices = useQuery({ queryKey: ["parcel-offices"], queryFn: async () => (await api.get<ParcelOffice[]>("parcel-offices")).data });
  const open = offices.data?.filter((o) => o.isActive);
  if (open?.length) return <ParcelForm offices={open} onClose={onClose} />;
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="New parcel"
      footer={open && <Button variant="primary" onClick={onNeedOffice}>Go to Our offices</Button>}
    >
      {open ? (
        <p className="text-sm">Add your office first. The driver needs to know where to collect the parcel.</p>
      ) : offices.error ? (
        <ErrorState error={offices.error} onRetry={() => offices.refetch()} />
      ) : (
        <LogoLoader label="Loading…" />
      )}
    </Modal>
  );
}

function ParcelForm({ offices, onClose }: { offices: ParcelOffice[]; onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const requestKey = useRequestKey();
  const [officeId, setOfficeId] = useState(offices[0].id);
  const [sender, setSender] = useState({ phone: "", name: "" });
  const [f, setF] = useState({ receiverName: "", receiverPhone: "", category: "", size: "" as Size | "", fragile: false, payer: "me", note: "" });
  const [to, setTo] = useState<PickedPlace>({ address: "", spot: null });
  const [tried, setTried] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const office = offices.find((o) => o.id === officeId) ?? offices[0];

  const quote = useQuery({
    queryKey: ["parcel-quote", office.id, to.spot],
    queryFn: async () => (await api.post<{ distanceMeters: number; prices: Record<Size, Amount | null> }>("parcels/quote", { officeId: office.id, dropoff: to.spot })).data,
    enabled: !!to.spot,
    retry: false,
  });
  const price = f.size ? quote.data?.prices[f.size] : null;

  const errors = {
    phone: !isMobile(sender.phone) ? "Enter a 10-digit mobile number." : undefined,
    name: sender.name.trim().length < 2 ? "Enter the name." : undefined,
    receiverPhone: !isMobile(f.receiverPhone) ? "Enter a 10-digit mobile number." : undefined,
    receiverName: f.receiverName.trim().length < 2 ? "Enter the name." : undefined,
    address: to.address.trim().length < 2 ? "Enter the address." : undefined,
    spot: !to.spot ? "Click the map where it goes." : undefined,
    category: !f.category ? "Choose what it is." : undefined,
    size: !f.size ? "Choose a size." : quote.data && !price ? "This size has no price. Set it in Prices and opening." : undefined,
  };
  const wrong = Object.values(errors).some(Boolean);
  const shown: Partial<typeof errors> = tried ? errors : {};

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        officeId: office.id,
        senderName: sender.name.trim(),
        senderPhone: sender.phone.trim(),
        dropoff: { ...to.spot, address: to.address.trim() },
        ...f,
        receiverName: f.receiverName.trim(),
        receiverPhone: f.receiverPhone.trim(),
        note: f.note.trim() || null,
        expectedTotal: price!.amount,
      };
      return (await api.post<Order>("parcels", body, requestKey(body))).data;
    },
    onSuccess: (o) => {
      toast.success("Parcel saved", { description: "Give the customer the delivery code, then send it with a driver." });
      qc.invalidateQueries({ queryKey: ["list", "orders"] });
      qc.invalidateQueries({ queryKey: ["orders-to-confirm"] });
      onClose();
      router.push(`/orders/${o.id}`);
    },
    onError: (e: Error) => {
      toast.error("Not saved", { description: e.message });
      void quote.refetch(); // the price may have changed
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="New parcel"
      description="For a customer who brings a parcel to your office."
      footer={
        <>
          <p className="mr-auto self-center text-sm">
            {tried && wrong ? (
              <span className="text-danger">Check the red notes above.</span>
            ) : quote.error ? (
              <span className="text-danger">{quote.error.message}</span>
            ) : price ? (
              <>
                <span className="font-semibold">{money(price.amount)}</span>
                <span className="text-muted"> for {km(quote.data!.distanceMeters)}. {f.payer === "me" ? "Take the money now." : "The receiver pays the driver."}</span>
              </>
            ) : quote.isFetching ? (
              <span className="text-muted">Getting the price…</span>
            ) : (
              <span className="text-muted">Choose the place and size to see the price.</span>
            )}
          </p>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            disabled={tried && !wrong && !price}
            onClick={() => {
              setTried(true);
              if (!wrong && price) save.mutate();
            }}
          >
            Save parcel
          </Button>
        </>
      }
    >
      {offices.length > 1 && (
        <Field label="Your office" className="mb-5">
          <Select value={office.id} onChange={(e) => setOfficeId(e.target.value)}>
            {offices.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </Select>
        </Field>
      )}
      <Heading>Who sends it?</Heading>
      <CustomerFields value={sender} onChange={setSender} errors={shown} />

      <Heading>Who gets it?</Heading>
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Field label="Receiver's mobile" hint="The driver calls this number" error={shown.receiverPhone}>
          <Input type="tel" maxLength={20} value={f.receiverPhone} onChange={(e) => set("receiverPhone", e.target.value)} />
        </Field>
        <Field label="Receiver's name" error={shown.receiverName}>
          <Input maxLength={80} value={f.receiverName} onChange={(e) => set("receiverName", e.target.value)} />
        </Field>
      </div>
      <PlaceField label="Deliver to" value={to} onChange={setTo} near={office} errors={shown} />

      <Heading>What is it?</Heading>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kind" error={shown.category}>
          <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">Choose</option>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </Select>
        </Field>
        <Field label="Size" error={shown.size}>
          <Select value={f.size} onChange={(e) => set("size", e.target.value as Size)}>
            <option value="">Choose</option>
            {SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="Who pays?">
          <Select value={f.payer} onChange={(e) => set("payer", e.target.value)}>
            <option value="me">The sender, here in cash</option>
            <option value="receiver">The receiver, at delivery</option>
          </Select>
        </Field>
        <Field label="Note for the driver (optional)">
          <Input maxLength={200} value={f.note} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
        <p className="text-sm font-medium">It can break easily</p>
        <Switch checked={f.fragile} onChange={(v) => set("fragile", v)} label="It can break easily" />
      </div>
    </Modal>
  );
}
