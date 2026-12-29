"use client";

import { useQuery } from "@tanstack/react-query";
import { api, toPage } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { Field, Input } from "@/components/ui/primitives";

/** The 10 digits of a Nepali mobile number, however it was typed. */
export const mobileDigits = (phone: string) => phone.replace(/\D/g, "").replace(/^977(?=\d{10}$)/, "");
export const isMobile = (phone: string) => /^9\d{9}$/.test(mobileDigits(phone));

interface Person {
  phone: string | null;
  fullName: string | null;
}

/** Phone and name of a customer in the office. The phone comes first: we may know them already. */
export function CustomerFields({
  value,
  onChange,
  errors,
}: {
  value: { phone: string; name: string };
  onChange: (v: { phone: string; name: string }) => void;
  errors: { phone?: string; name?: string };
}) {
  const digits = useDebounced(isMobile(value.phone) ? mobileDigits(value.phone) : "");
  const known = useQuery({
    queryKey: ["customer-by-phone", digits],
    queryFn: async () => toPage<Person>(await api.get("users", { q: digits, limit: 5 })).items.find((u) => u.phone?.endsWith(digits)) ?? null,
    enabled: !!digits,
  }).data;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Mobile number" error={errors.phone} hint={known?.fullName ? `Already a customer: ${known.fullName}` : "They can see this in the app later with this number"}>
        <Input type="tel" maxLength={20} value={value.phone} onChange={(e) => onChange({ ...value, phone: e.target.value })} />
      </Field>
      <Field label="Name" error={errors.name}>
        <Input maxLength={80} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </Field>
    </div>
  );
}
