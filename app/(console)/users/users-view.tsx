"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, Search, ShieldCheck, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { dateOnly } from "@/lib/format";
import { userMap } from "@/lib/mappers";
import { CursorPager, DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, Field, Input, Select, StatusBadge, Textarea } from "@/components/ui/primitives";
import { IdChip } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { PersonCell } from "@/components/entities";

const BLOCK_PRESETS = ["Fraudulent activity", "Abusive behaviour reported", "Repeated no-shows", "Payment chargebacks"];

export function UsersView() {
  const qc = useQueryClient();
  // ?q= lets the global search open this list pre-filtered
  const urlQ = useSearchParams().get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const [seenQ, setSeenQ] = useState(urlQ);
  if (seenQ !== urlQ) {
    setSeenQ(urlQ);
    setQ(urlQ);
  }
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const debouncedQ = useDebounced(q.trim());
  const list = useCursorList<AnyRecord>("users", { q: debouncedQ, role, status }, { limit: 25 });

  const [target, setTarget] = useState<{ user: AnyRecord; action: "block" | "unblock" } | null>(null);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const id = userMap.id(target!.user);
      return target!.action === "block"
        ? api.post(`users/${id}/block`, { reason: reason.trim() })
        : api.post(`users/${id}/unblock`);
    },
    onSuccess: () => {
      toast.success(target!.action === "block" ? "User blocked" : "User unblocked", {
        description: userMap.name(target!.user) ?? userMap.phone(target!.user),
      });
      qc.invalidateQueries({ queryKey: ["list", "users"] });
      setTarget(null);
      setReason("");
    },
    onError: (e: Error) => toast.error("Action failed", { description: e.message }),
  });

  const columns: Column<AnyRecord>[] = [
    {
      key: "user",
      header: "User",
      cell: (u) => <PersonCell name={userMap.name(u)} sub={userMap.phone(u) ?? userMap.email(u)} avatar={userMap.avatar(u)} />,
    },
    { key: "email", header: "Email", cell: (u) => userMap.email(u) ?? <span className="text-subtle">—</span> },
    {
      key: "role",
      header: "Role",
      cell: (u) => (
        <Badge tone={userMap.role(u) === "driver" ? "info" : "primary"} className="capitalize">
          {userMap.role(u) ?? "—"}
        </Badge>
      ),
    },
    { key: "status", header: "Status", cell: (u) => <StatusBadge status={userMap.status(u) ?? (userMap.isBlocked(u) ? "blocked" : "active")} /> },
    { key: "id", header: "ID", cell: (u) => <IdChip id={userMap.id(u)} /> },
    { key: "joined", header: "Joined", cell: (u) => <span className="text-xs text-muted">{dateOnly(userMap.createdAt(u))}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (u) => (
        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          {userMap.isBlocked(u) ? (
            <Button size="sm" icon={<ShieldCheck className="size-3.5 text-success" />} onClick={() => setTarget({ user: u, action: "unblock" })}>
              Unblock
            </Button>
          ) : (
            <Button size="sm" icon={<Ban className="size-3.5 text-danger" />} onClick={() => setTarget({ user: u, action: "block" })}>
              Block
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Users" description="Passengers and drivers registered on Magic Ride." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input placeholder="Search name, phone or email…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-40">
            <option value="">All roles</option>
            <option value="passenger">Passengers</option>
            <option value="driver">Drivers</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="deleted">Deleted</option>
          </Select>
          {(q || role || status) && (
            <Button variant="ghost" size="sm" icon={<X className="size-3.5" />} onClick={() => { setQ(""); setRole(""); setStatus(""); }}>
              Clear
            </Button>
          )}
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(u, i) => userMap.id(u) ?? String(i)}
        />
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={list.data?.items.length} loading={list.isFetching} />
      </Card>

      <Modal
        open={Boolean(target)}
        onClose={() => { setTarget(null); setReason(""); }}
        size="sm"
        title={target?.action === "block" ? "Block user" : "Unblock user"}
        description={
          target?.action === "block"
            ? "Blocked users are signed out and can't book or accept rides."
            : "The user will regain access to the app immediately."
        }
        footer={
          <>
            <Button onClick={() => { setTarget(null); setReason(""); }}>Cancel</Button>
            <Button
              variant={target?.action === "block" ? "danger" : "primary"}
              disabled={target?.action === "block" && reason.trim().length < 3}
              loading={mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {target?.action === "block" ? "Block user" : "Unblock user"}
            </Button>
          </>
        }
      >
        {target && (
          <div className="space-y-4">
            <PersonCell name={userMap.name(target.user)} sub={userMap.phone(target.user)} size={40} />
            {target.action === "block" && (
              <>
                <div className="flex flex-wrap gap-2">
                  {BLOCK_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReason(p)}
                      className="rounded-full border border-border px-2.5 py-1 text-xs text-muted hover:border-primary hover:text-primary"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <Field label="Reason" hint="Required. Stored in the audit log.">
                  <Textarea maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
