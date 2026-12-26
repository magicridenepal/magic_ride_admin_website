"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { dateOnly, relativeTime, str } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/hooks";
import { findRows } from "@/lib/reports";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, Field, Input, Select, StatusBadge, type Tone } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { PersonCell } from "@/components/entities";
import type { AnyRecord } from "@/lib/api";

const ROLE_INFO: Record<string, { tone: Tone; desc: string }> = {
  super_admin: { tone: "neutral", desc: "Can do everything, including staff accounts and app settings." },
  operations: { tone: "neutral", desc: "Runs the day: rides, drivers, documents, SOS, areas and prices." },
  support: { tone: "neutral", desc: "Helps riders and drivers: accounts, rides and SOS." },
  finance: { tone: "neutral", desc: "Handles money: reports, ride price changes and prices." },
};

function generatePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
  const arr = new Uint32Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

function CreateStaffModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ fullName: "", email: "", role: "support", password: "" });
  const [show, setShow] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
  const valid = form.fullName.trim().length >= 2 && emailOk && form.password.length >= 10;

  const create = useMutation({
    mutationFn: () => api.post("staff", { ...form, fullName: form.fullName.trim(), email: form.email.trim() }),
    onSuccess: () => {
      toast.success("Account created", { description: `Share the password with ${form.email} securely.` });
      qc.invalidateQueries({ queryKey: ["staff"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't create the account", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Add a staff member"
      description="Give them this email and password. After their first sign-in they should turn on 2-step sign-in under My account."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={create.isPending} onClick={() => create.mutate()}>
            Create account
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Full name">
          <Input value={form.fullName} maxLength={120} onChange={(e) => set("fullName", e.target.value)} />
        </Field>
        <Field label="Email" error={form.email && !emailOk ? "Enter a valid email" : undefined}>
          <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="What can they do?" hint={ROLE_INFO[form.role]?.desc}>
          <Select value={form.role} onChange={(e) => set("role", e.target.value)}>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </Select>
        </Field>
        <Field label="First password" hint="At least 10 characters. Send it to them privately." error={form.password && form.password.length < 10 ? "Too short" : undefined}>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={show ? "text" : "password"}
                value={form.password}
                maxLength={200}
                onChange={(e) => set("password", e.target.value)}
                className="pr-9 font-mono"
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-subtle hover:text-fg" aria-label="Show or hide password">
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <Button
              type="button"
              icon={<RefreshCw className="size-3.5" />}
              onClick={() => {
                set("password", generatePassword());
                setShow(true);
              }}
            >
              Make one for me
            </Button>
          </div>
        </Field>
      </div>
    </Modal>
  );
}

export function StaffView() {
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ["staff"], queryFn: async () => findRows((await api.get("staff")).data) });

  const columns: Column<AnyRecord>[] = [
    { key: "name", header: "Name", cell: (s) => <PersonCell name={str(s, "fullName", "name")} sub={str(s, "email")} /> },
    {
      key: "role",
      header: "Role",
      cell: (s) => {
        const role = str(s, "role") ?? "";
        return <Badge tone={ROLE_INFO[role]?.tone ?? "neutral"}>{ROLE_LABELS[role] ?? role}</Badge>;
      },
    },
    {
      key: "2fa",
      header: "2-step sign-in",
      cell: (s) =>
        s.totpEnabled === true ? (
          <span className="inline-flex items-center gap-1 text-xs text-success"><ShieldCheck className="size-3.5" /> On</span>
        ) : s.totpEnabled === false ? (
          <span className="text-xs text-warning">Off</span>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    { key: "status", header: "Status", cell: (s) => <StatusBadge status={str(s, "status") ?? (s.isActive === false ? "disabled" : "active")} /> },
    { key: "last", header: "Last signed in", cell: (s) => <span className="text-xs text-muted">{relativeTime(str(s, "lastLoginAt", "lastSeenAt"))}</span> },
    { key: "created", header: "Added", cell: (s) => <span className="text-xs text-muted">{dateOnly(str(s, "createdAt"))}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Staff accounts"
        description="People who can sign in to this panel, and what each of them is allowed to do."
        actions={
          <Button variant="primary" icon={<UserPlus className="size-4" />} onClick={() => setCreating(true)}>
            Add staff member
          </Button>
        }
      />
      <Card>
        <DataTable
          columns={columns}
          rows={q.data}
          loading={q.isLoading}
          error={q.error}
          onRetry={() => q.refetch()}
          rowKey={(s, i) => str(s, "id") ?? String(i)}
          skeletonRows={4}
        />
      </Card>
      <h2 className="mb-2 mt-8 text-[15px] font-semibold">What each role can do</h2>
      <dl className="max-w-2xl text-sm">
        {Object.entries(ROLE_INFO).map(([role, info]) => (
          <div key={role} className="grid gap-x-4 border-t border-border py-2.5 sm:grid-cols-[9rem_1fr]">
            <dt className="font-medium">{ROLE_LABELS[role]}</dt>
            <dd className="text-muted">{info.desc}</dd>
          </div>
        ))}
      </dl>
      {creating && <CreateStaffModal onClose={() => setCreating(false)} />}
    </>
  );
}
