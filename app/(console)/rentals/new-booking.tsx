"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { useRequestKey } from "@/lib/hooks";
import { lengthText, MAX_LENGTH, type RentalBooking, type RentalItem, type RentalUnit } from "@/lib/rentals";
import { CustomerFields, isMobile } from "@/components/customer-fields";
import { ErrorState } from "@/components/ui/feedback";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Modal } from "@/components/ui/modal";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { useRentalTypes } from "./types-tab";

const UNITS: RentalUnit[] = ["hour", "day", "month"];
const UNIT_LABELS: Record<RentalUnit, string> = { hour: "Hours", day: "Days", month: "Months (30 days each)" };

/** For a customer who comes to the office to rent something without using the app. */
export function NewBooking({ onClose, onSaved }: { onClose: () => void; onSaved: (b: RentalBooking) => void }) {
  const qc = useQueryClient();
  const requestKey = useRequestKey();
  const q = useQuery({ queryKey: ["rental-items"], queryFn: async () => (await api.get<RentalItem[]>("rental-items")).data });
  const types = useRentalTypes().data;
  const items = q.data?.filter((i) => i.isActive && i.type.isActive);
  const [customer, setCustomer] = useState({ phone: "", name: "" });
  const [itemId, setItemId] = useState("");
  const [chosenUnit, setUnit] = useState<RentalUnit | null>(null);
  const [length, setLength] = useState("1");
  const [taken, setTaken] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const item = items?.find((i) => i.id === itemId);
  const units = UNITS.filter((u) => item?.prices[u]);
  const unit = chosenUnit && units.includes(chosenUnit) ? chosenUnit : units[0];
  const n = Number(length);
  const goodLength = !!unit && Number.isInteger(n) && n >= 1 && n <= MAX_LENGTH[unit];
  const total = item && unit && goodLength ? item.prices[unit]!.amount * n : null;

  const errors = {
    phone: !isMobile(customer.phone) ? "Enter a 10-digit mobile number." : undefined,
    name: customer.name.trim().length < 2 ? "Enter the name." : undefined,
    item: !item ? "Choose what they rent." : undefined,
    length: item && unit && !goodLength ? `Enter 1 to ${MAX_LENGTH[unit]}.` : undefined,
    startsAt: !taken && !startsAt ? "Choose a day and time." : undefined,
  };
  const wrong = Object.values(errors).some(Boolean);
  const shown: Partial<typeof errors> = tried ? errors : {};

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        customerName: customer.name.trim(),
        customerPhone: customer.phone.trim(),
        itemId,
        unit,
        length: n,
        taken,
        startsAt: taken ? null : new Date(startsAt).toISOString(),
        note: note.trim() || null,
        expectedTotal: total,
        expectedDeposit: item!.deposit.amount,
      };
      return (await api.post<RentalBooking>("rental-bookings", body, requestKey(body))).data;
    },
    onSuccess: (b) => {
      toast.success(taken ? "Saved, the customer has it now" : "Reserved for the customer");
      qc.invalidateQueries({ queryKey: ["list", "rental-bookings"] });
      qc.invalidateQueries({ queryKey: ["rental-items"] });
      onSaved(b);
    },
    onError: (e: Error) => {
      toast.error("Not saved", { description: e.message });
      void q.refetch(); // the price may have changed
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="New booking"
      description="For a customer who comes to your office."
      footer={
        items?.length ? (
          <>
            <p className="mr-auto self-center text-sm">
              {tried && wrong ? (
                <span className="text-danger">Check the red notes above.</span>
              ) : (
                total !== null && unit && (
                  <>
                    <span className="font-semibold">{money(total)}</span>
                    <span className="text-muted">
                      {" "}for {lengthText(n, unit)}{item!.deposit.amount ? `, and ${money(item!.deposit.amount)} deposit` : ""}
                    </span>
                  </>
                )
              )}
            </p>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              loading={save.isPending}
              onClick={() => {
                setTried(true);
                if (!wrong) save.mutate();
              }}
            >
              Save booking
            </Button>
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      {!items ? (
        q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <LogoLoader label="Loading…" />
      ) : !items.length ? (
        <p className="text-sm">There is nothing to rent yet. Add it in Things to rent first.</p>
      ) : (
        <>
          <CustomerFields value={customer} onChange={setCustomer} errors={shown} />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="What do they rent?" className="sm:col-span-2" error={shown.item} hint={types?.find((t) => t.id === item?.type.id)?.bringNote}>
              <Select value={itemId} onChange={(e) => setItemId(e.target.value)}>
                <option value="">Choose</option>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.type.name}), {i.address}</option>)}
              </Select>
            </Field>
            {item && (
              <>
                <Field label="Rent by">
                  <Select value={unit} onChange={(e) => setUnit(e.target.value as RentalUnit)}>
                    {units.map((u) => <option key={u} value={u}>{UNIT_LABELS[u]}, {money(item.prices[u]!.amount)} each</option>)}
                  </Select>
                </Field>
                <Field label="How many?" error={shown.length}>
                  <Input inputMode="numeric" maxLength={2} value={length} onChange={(e) => setLength(e.target.value.replace(/\D/g, ""))} />
                </Field>
              </>
            )}
            <Field label="When?">
              <Select value={taken ? "now" : "later"} onChange={(e) => setTaken(e.target.value === "now")}>
                <option value="now">They take it now</option>
                <option value="later">They come back for it later</option>
              </Select>
            </Field>
            {!taken && (
              <Field label="From" error={shown.startsAt}>
                <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
              </Field>
            )}
            <Field label="Note (optional)" className={taken ? undefined : "sm:col-span-2"}>
              <Input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
        </>
      )}
    </Modal>
  );
}
