"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAdminMe } from "@/lib/hooks";
import { canEditRentals, ICON_LABELS, type RentalType } from "@/lib/rentals";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { Badge, Button, Card, CardHeader, Field, Input, Select, Switch } from "@/components/ui/primitives";

export const useRentalTypes = () =>
  useQuery({ queryKey: ["rental-types"], queryFn: async () => (await api.get<RentalType[]>("rental-types")).data });

function TypeForm({ type, nextPosition, onClose }: { type?: RentalType; nextPosition: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: type?.name ?? "",
    icon: type?.icon ?? "other",
    bringNote: type?.bringNote ?? "",
    position: String(type?.position ?? nextPosition),
    isActive: type?.isActive ?? true,
  });
  const [tried, setTried] = useState(false);
  const [removing, setRemoving] = useState(false);
  const position = Number(f.position);
  const errors = {
    name: f.name.trim().length < 2 ? "Enter a name." : undefined,
    position: !/^\d{1,3}$/.test(f.position) ? "Enter a number from 0 to 999." : undefined,
  };
  const done = (message: string) => {
    toast.success(message);
    qc.invalidateQueries({ queryKey: ["rental-types"] });
    qc.invalidateQueries({ queryKey: ["rental-items"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, name: f.name.trim(), bringNote: f.bringNote.trim() || null, position };
      return type ? api.put(`rental-types/${type.id}`, body) : api.post("rental-types", body);
    },
    onSuccess: () => done(type ? "Type saved" : "Type added"),
    onError: (e: Error) => toast.error("Not saved", { description: e.message }),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`rental-types/${type!.id}`),
    onSuccess: () => done("Type deleted"),
    onError: (e: Error) => toast.error("Not deleted", { description: e.message }),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={type ? "Change type" : "Add type"}
      footer={
        <>
          {type &&
            (removing ? (
              <Button variant="danger" className="mr-auto" loading={remove.isPending} onClick={() => remove.mutate()}>Yes, delete this type</Button>
            ) : (
              <Button variant="ghost" className="mr-auto" onClick={() => setRemoving(true)}>Delete</Button>
            ))}
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (!errors.name && !errors.position) save.mutate();
            }}
          >
            {type ? "Save" : "Add type"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" hint="For example Cycle, Room or Camera" error={tried ? errors.name : undefined}>
          <Input maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Picture in the app">
          <Select value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })}>
            {Object.entries(ICON_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Select>
        </Field>
        <Field label="What must the customer bring? (optional)" hint="Customers read this before they book" className="sm:col-span-2">
          <Input maxLength={200} placeholder="Bring your driving licence" value={f.bringNote} onChange={(e) => setF({ ...f, bringNote: e.target.value })} />
        </Field>
        <Field label="Place in the list" hint="1 is shown first" error={tried ? errors.position : undefined}>
          <Input inputMode="numeric" value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} />
        </Field>
        <div className="flex items-center justify-between gap-3 text-sm sm:pt-5">
          Show in the app <Switch checked={f.isActive} onChange={(isActive) => setF({ ...f, isActive })} label="Show in the app" />
        </div>
      </div>
    </Modal>
  );
}

export function TypesTab() {
  const canEdit = canEditRentals(useAdminMe().data?.role);
  const q = useRentalTypes();
  const [open, setOpen] = useState<RentalType | "new" | null>(null);
  const add = canEdit && <Button variant="primary" size="sm" icon={<Plus className="size-3.5" />} onClick={() => setOpen("new")}>Add type</Button>;
  const columns: Column<RentalType>[] = [
    { key: "name", header: "Type", cell: (t) => <span className="font-medium">{t.name}</span> },
    { key: "bring", header: "Customer must bring", cell: (t) => <span className="text-muted">{t.bringNote ?? "Nothing"}</span> },
    { key: "items", header: "Listed", align: "right", cell: (t) => <span className="tabular">{t.items}</span> },
    {
      key: "state",
      header: "In the app",
      cell: (t) => (!t.isActive ? <Badge>Hidden</Badge> : t.items ? <Badge tone="success">Shown</Badge> : <Badge tone="warning">Nothing listed yet</Badge>),
    },
  ];
  return (
    <Card>
      <CardHeader title="Types" description="Add any kind of thing you want to rent out." actions={add} />
      <DataTable
        columns={columns}
        rows={q.data}
        loading={q.isLoading}
        error={q.data ? null : q.error}
        onRetry={() => q.refetch()}
        rowKey={(t) => t.id}
        onRowClick={canEdit ? setOpen : undefined}
        empty={<EmptyState title="No types yet" description="Add the first one, for example Cycle." action={add} />}
      />
      {open && (
        <TypeForm type={open === "new" ? undefined : open} nextPosition={Math.max(0, ...(q.data ?? []).map((t) => t.position)) + 1} onClose={() => setOpen(null)} />
      )}
    </Card>
  );
}
