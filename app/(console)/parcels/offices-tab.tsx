"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAdminMe } from "@/lib/hooks";
import type { ParcelOffice } from "@/lib/orders";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/feedback";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { OfficeForm } from "./office-form";

const COLUMNS: Column<ParcelOffice>[] = [
  {
    key: "name",
    header: "Office",
    cell: (o) => (
      <div className="leading-tight">
        <p className="font-medium">{o.name}</p>
        <p className="max-w-64 truncate text-xs text-muted">{o.address}</p>
      </div>
    ),
  },
  { key: "phone", header: "Phone", cell: (o) => <span className="tabular whitespace-nowrap">{o.phone}</span> },
  { key: "hours", header: "Open hours", cell: (o) => <span className="tabular whitespace-nowrap text-muted">{o.opensAt === o.closesAt ? "All day" : `${o.opensAt} to ${o.closesAt}`}</span> },
  { key: "state", header: "In the app", cell: (o) => (!o.isActive ? <Badge>Hidden</Badge> : o.isOpenNow ? <Badge tone="success" dot>Open now</Badge> : <Badge>Closed now</Badge>) },
];

export function OfficesTab() {
  const role = useAdminMe().data?.role;
  const canEdit = role === "super_admin" || role === "operations";
  const [open, setOpen] = useState<ParcelOffice | "new" | null>(null);
  const q = useQuery({ queryKey: ["parcel-offices"], queryFn: async () => (await api.get<ParcelOffice[]>("parcel-offices")).data });
  const add = canEdit && (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setOpen("new")}>Add office</Button>
  );
  return (
    <Card>
      {!!q.data?.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <p className="text-sm text-muted">Customers choose one of these when they bring a parcel to you.</p>
          {add}
        </div>
      )}
      <DataTable
        columns={COLUMNS}
        rows={q.data}
        loading={q.isLoading}
        error={q.data ? null : q.error}
        onRetry={() => q.refetch()}
        rowKey={(o) => o.id}
        onRowClick={canEdit ? setOpen : undefined}
        empty={<EmptyState title="No offices yet" description="Add your office and customers can bring parcels to you. Until then, a driver collects every parcel." action={add} />}
      />
      {open && <OfficeForm office={open === "new" ? undefined : open} onClose={() => setOpen(null)} />}
    </Card>
  );
}
