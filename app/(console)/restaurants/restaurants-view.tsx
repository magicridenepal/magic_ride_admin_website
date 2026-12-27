"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAdminMe, useClientValue } from "@/lib/hooks";
import { money } from "@/lib/format";
import type { Restaurant } from "@/lib/orders";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { RestaurantForm } from "./restaurant-form";

export const canEditFood = (role?: string) => role === "super_admin" || role === "operations";

export function openText(r: Restaurant) {
  return r.opensAt === r.closesAt ? "All day" : `${r.opensAt} to ${r.closesAt}`;
}

export function RestaurantsView() {
  const router = useRouter();
  const me = useAdminMe();
  const started = useClientValue(() => true, false); // the menu may already know the role while this page is still starting
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const q = useQuery({ queryKey: ["restaurants"], queryFn: async () => (await api.get<Restaurant[]>("restaurants")).data });
  const word = search.trim().toLowerCase();
  const rows = q.data?.filter((r) => !word || `${r.name} ${r.address} ${r.phone}`.toLowerCase().includes(word));
  const add = started && canEditFood(me.data?.role) && (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Add restaurant</Button>
  );

  const columns: Column<Restaurant>[] = [
    {
      key: "name",
      header: "Restaurant",
      cell: (r) => (
        <div className="leading-tight">
          <p className="font-medium">{r.name}</p>
          <p className="max-w-64 truncate text-xs text-muted">{r.address}</p>
        </div>
      ),
    },
    { key: "phone", header: "Phone", cell: (r) => <span className="tabular whitespace-nowrap">{r.phone}</span> },
    { key: "hours", header: "Open hours", cell: (r) => <span className="tabular whitespace-nowrap text-muted">{openText(r)}</span> },
    { key: "dishes", header: "Dishes", align: "right", cell: (r) => <span className="tabular">{r.dishes ?? 0}</span> },
    { key: "fee", header: "Delivery charge", align: "right", cell: (r) => <span className="tabular whitespace-nowrap">{money(r.deliveryFee.amount)}</span> },
    {
      key: "state",
      header: "In the app",
      cell: (r) =>
        !r.isActive ? <Badge>Hidden</Badge> : !r.dishes ? <Badge tone="warning">Needs dishes</Badge> : r.isOpenNow ? <Badge tone="success" dot>Open now</Badge> : <Badge>Closed now</Badge>,
    },
  ];

  return (
    <>
      <PageHeader title="Restaurants" description="Places customers can order food from. Click one to change its details or its menu." actions={add} />
      <Card>
        {!!q.data?.length && (
          <div className="border-b border-border p-4">
            <Input placeholder="Search by name, address or phone" aria-label="Search restaurants" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:w-80" />
          </div>
        )}
        <DataTable
          columns={columns}
          rows={rows}
          loading={q.isLoading}
          error={q.data ? null : q.error}
          onRetry={() => q.refetch()}
          rowKey={(r) => r.id}
          onRowClick={(r) => router.push(`/restaurants/${r.id}`)}
          empty={word ? undefined : <EmptyState title="No restaurants yet" description="Add the first restaurant, then its dishes." action={add} />}
        />
      </Card>
      {adding && <RestaurantForm onClose={() => setAdding(false)} onSaved={(r) => router.push(`/restaurants/${r.id}`)} />}
    </>
  );
}
