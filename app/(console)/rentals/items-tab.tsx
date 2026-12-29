"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { useAdminMe } from "@/lib/hooks";
import { canEditRentals, type RentalItem, type RentalUnit } from "@/lib/rentals";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/feedback";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { ItemForm } from "./item-form";
import { useRentalTypes } from "./types-tab";

const UNITS: RentalUnit[] = ["hour", "day", "month"];

export function ItemsTab({ onAddType }: { onAddType: () => void }) {
  const canEdit = canEditRentals(useAdminMe().data?.role);
  const types = useRentalTypes().data;
  const q = useQuery({ queryKey: ["rental-items"], queryFn: async () => (await api.get<RentalItem[]>("rental-items")).data });
  const [typeId, setTypeId] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<RentalItem | "new" | null>(null);
  const word = search.trim().toLowerCase();
  const rows = q.data?.filter((i) => (!typeId || i.type.id === typeId) && (!word || `${i.name} ${i.address} ${i.phone}`.toLowerCase().includes(word)));
  const noTypes = types?.length === 0;
  const add = canEdit && types && (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => (noTypes ? onAddType() : setOpen("new"))}>
      {noTypes ? "Add a type first" : "Add something to rent"}
    </Button>
  );
  const columns: Column<RentalItem>[] = [
    {
      key: "name",
      header: "Name",
      cell: (i) => (
        <div className="flex items-center gap-3">
          {i.photoUrls[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={i.photoUrls[0]} alt="" className="size-10 shrink-0 rounded-md object-cover" />
          )}
          <div className="leading-tight">
            <p className="font-medium">{i.name}</p>
            <p className="max-w-64 truncate text-xs text-muted">{i.owner ? `Belongs to ${i.owner.name}. ` : ""}{i.address}</p>
          </div>
        </div>
      ),
    },
    { key: "type", header: "Type", cell: (i) => i.type.name },
    {
      key: "price",
      header: "Price",
      cell: (i) => (
        <div className="tabular whitespace-nowrap text-[13px] leading-5">
          {UNITS.map((u) => i.prices[u] && <p key={u}>{money(i.prices[u].amount)} a {u}</p>)}
        </div>
      ),
    },
    { key: "deposit", header: "Deposit", align: "right", cell: (i) => <span className="tabular whitespace-nowrap">{i.deposit.amount ? money(i.deposit.amount) : "None"}</span> },
    { key: "quantity", header: "You have", align: "right", cell: (i) => <span className="tabular">{i.quantity}</span> },
    { key: "open", header: "Open bookings", align: "right", cell: (i) => <span className="tabular">{i.openBookings}</span> },
    {
      key: "state",
      header: "In the app",
      cell: (i) => (!i.isActive ? <Badge>Hidden</Badge> : !i.type.isActive ? <Badge>Type is hidden</Badge> : <Badge tone="success">Shown</Badge>),
    },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
        <Input placeholder="Search by name, address or phone" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:w-72" />
        <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="w-40" aria-label="Type">
          <option value="">All types</option>
          {types?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <div className="ml-auto">{add}</div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={q.isLoading}
        error={q.data ? null : q.error}
        onRetry={() => q.refetch()}
        rowKey={(i) => i.id}
        onRowClick={canEdit && types ? setOpen : undefined}
        empty={word || typeId ? undefined : <EmptyState title="Nothing to rent yet" description="Customers see a type in the app after you add the first thing to it." />}
      />
      {open && types && <ItemForm item={open === "new" ? undefined : open} types={types} onClose={() => setOpen(null)} />}
    </Card>
  );
}
