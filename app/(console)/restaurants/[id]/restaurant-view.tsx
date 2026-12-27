"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAdminMe } from "@/lib/hooks";
import { money } from "@/lib/format";
import type { Dish, Restaurant } from "@/lib/orders";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, CardHeader, cx, Field, Input, Switch } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { KeyValue } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { RupeeInput } from "@/components/ui/rupee-input";
import { PhotoField } from "../photo-field";
import { RestaurantForm } from "../restaurant-form";
import { canEditFood, openText } from "../restaurants-view";

const toBody = (d: Dish) => ({ ...d, price: d.price.amount });

function DishForm({ restaurantId, dish, sections, onClose }: { restaurantId: string; dish?: Dish; sections: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    section: dish?.section ?? sections.at(-1) ?? "",
    name: dish?.name ?? "",
    description: dish?.description ?? "",
    price: dish?.price.amount ?? (null as number | null),
    photoUrl: dish?.photoUrl ?? null,
    isVeg: dish?.isVeg ?? false,
    isAvailable: dish?.isAvailable ?? true,
  });
  const [tried, setTried] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const errors = {
    section: !f.section.trim() ? "Enter a menu section." : undefined,
    name: f.name.trim().length < 2 ? "Enter the dish name." : undefined,
    price: !f.price ? "Enter the price." : undefined,
  };
  const shown: Partial<typeof errors> = tried ? errors : {};
  const done = (message: string) => {
    toast.success(message);
    qc.invalidateQueries({ queryKey: ["restaurant", restaurantId] });
    qc.invalidateQueries({ queryKey: ["restaurants"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, section: f.section.trim(), name: f.name.trim(), description: f.description.trim() || null };
      return dish ? api.put(`menu/${dish.id}`, body) : api.post(`restaurants/${restaurantId}/menu`, body);
    },
    onSuccess: () => done(dish ? "Dish saved" : "Dish added"),
    onError: (e: Error) => toast.error("Dish not saved", { description: e.message }),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`menu/${dish!.id}`),
    onSuccess: () => done("Dish deleted"),
    onError: (e: Error) => toast.error("Dish not deleted", { description: e.message }),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={dish ? "Change dish" : "Add dish"}
      footer={
        <>
          {dish &&
            (removing ? (
              <Button variant="danger" className="mr-auto" loading={remove.isPending} onClick={() => remove.mutate()}>Yes, delete this dish</Button>
            ) : (
              <Button variant="ghost" className="mr-auto" onClick={() => setRemoving(true)}>Delete</Button>
            ))}
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            disabled={uploading}
            onClick={() => {
              setTried(true);
              if (!Object.values(errors).some(Boolean)) save.mutate();
            }}
          >
            {dish ? "Save" : "Add dish"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dish name" error={shown.name}><Input maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Price" error={shown.price}><RupeeInput value={f.price} onChange={(price) => setF({ ...f, price })} /></Field>
        <Field label="Menu section" hint="Dishes are grouped by this, for example Momo or Drinks" error={shown.section} className="sm:col-span-2">
          <Input maxLength={60} list="menu-sections" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} />
          <datalist id="menu-sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <Input maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <PhotoField value={f.photoUrl} onChange={(photoUrl) => setF((p) => ({ ...p, photoUrl }))} onBusy={setUploading} />
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">Vegetarian <Switch checked={f.isVeg} onChange={(isVeg) => setF({ ...f, isVeg })} label="Vegetarian" /></div>
          <div className="flex items-center justify-between gap-3">Available now <Switch checked={f.isAvailable} onChange={(isAvailable) => setF({ ...f, isAvailable })} label="Available now" /></div>
        </div>
      </div>
    </Modal>
  );
}

export function RestaurantView() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const me = useAdminMe();
  const canEdit = canEditFood(me.data?.role);
  const [editing, setEditing] = useState(false);
  const [dish, setDish] = useState<Dish | "new" | null>(null);
  const q = useQuery({ queryKey: ["restaurant", id], queryFn: async () => (await api.get<Restaurant>(`restaurants/${id}`)).data });
  const available = useMutation({
    mutationFn: (d: Dish) => api.put(`menu/${d.id}`, { ...toBody(d), isAvailable: !d.isAvailable }),
    onError: (e: Error) => toast.error("Not changed", { description: e.message }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["restaurant", id] }),
  });

  if (q.error && !q.data) return <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>;
  const r = q.data;
  if (!r) return <LogoLoader label="Loading restaurant…" fullPage />;
  const menu = r.menu ?? [];
  const sections = [...new Set(menu.map((d) => d.section))];
  const addDish = canEdit && <Button variant="primary" size="sm" icon={<Plus className="size-3.5" />} onClick={() => setDish("new")}>Add dish</Button>;

  return (
    <>
      <Link href="/restaurants" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg md:hidden">
        <ArrowLeft className="size-4" /> All restaurants
      </Link>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{r.name} {!r.isActive ? <Badge>Hidden</Badge> : r.isOpenNow ? <Badge tone="success" dot>Open now</Badge> : <Badge>Closed now</Badge>}</span>}
        description={r.cuisines.join(", ")}
        actions={canEdit && <Button icon={<Pencil className="size-3.5" />} onClick={() => setEditing(true)}>Change details</Button>}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="Menu" description={menu.length ? "Turn a dish off when the kitchen runs out of it." : undefined} actions={menu.length > 0 && addDish} />
          {!menu.length && <EmptyState title="No dishes yet" description="Customers see this restaurant after you add its first dish." action={addDish} />}
          {sections.map((s) => (
            <section key={s}>
              <h3 className="border-b border-border bg-surface-2/50 px-5 py-2 text-[13px] font-medium text-muted">{s}</h3>
              <ul className="divide-y divide-border border-b border-border">
                {menu.filter((d) => d.section === s).map((d) => (
                  <li key={d.id} className="flex items-center gap-4 px-5 py-3">
                    {d.photoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.photoUrl} alt="" className="size-11 shrink-0 rounded-md object-cover" />
                    )}
                    <div className={cx("min-w-0 flex-1 text-sm", !d.isAvailable && "opacity-55")}>
                      <p className="font-medium">{d.name} {d.isVeg && <Badge tone="success">Veg</Badge>}</p>
                      {d.description && <p className="truncate text-[13px] text-muted">{d.description}</p>}
                    </div>
                    <span className="tabular whitespace-nowrap text-sm font-medium">{money(d.price.amount)}</span>
                    <Switch checked={d.isAvailable} onChange={() => available.mutate(d)} label={`${d.name} available`} disabled={!canEdit || available.isPending} />
                    {canEdit && <Button variant="ghost" size="icon" aria-label={`Change ${d.name}`} onClick={() => setDish(d)}><Pencil className="size-3.5" /></Button>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Card>
        <Card>
          <CardHeader title="Details" />
          <div className="p-5">
            <KeyValue
              columns={1}
              items={[
                ["Phone", <a key="p" href={`tel:${r.phone}`} className="text-primary hover:underline">{r.phone}</a>],
                ["Address", r.address],
                ["Open hours", openText(r)],
                ["Delivery charge", r.deliveryFee.amount ? money(r.deliveryFee.amount) : "Free"],
                ["Delivers up to", `${r.maxDistanceKm} km`],
                ["Usual delivery time", r.deliveryMinutes ? `${r.deliveryMinutes} minutes` : "Not set"],
              ]}
            />
          </div>
        </Card>
      </div>
      {editing && <RestaurantForm restaurant={r} onClose={() => setEditing(false)} />}
      {dish && <DishForm restaurantId={r.id} dish={dish === "new" ? undefined : dish} sections={sections} onClose={() => setDish(null)} />}
    </>
  );
}
