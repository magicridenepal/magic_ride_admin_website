"use client";

import { Bike, Car, MapPin, Navigation } from "lucide-react";
import { Avatar } from "./ui/primitives";

export function PersonCell({
  name,
  sub,
  avatar,
  size = 30,
}: {
  name?: string;
  sub?: string;
  avatar?: string;
  size?: number;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={name ?? sub} src={avatar} size={size} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-fg">{name ?? <span className="text-subtle">Unnamed</span>}</p>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}

export function RouteCell({ from, to, compact }: { from?: string; to?: string; compact?: boolean }) {
  return (
    <div className={compact ? "max-w-[260px] space-y-0.5" : "space-y-2"}>
      <p className="flex items-start gap-1.5 text-xs text-fg">
        <Navigation className="mt-0.5 size-3 shrink-0 text-success" />
        <span className={compact ? "truncate" : ""}>{from ?? "—"}</span>
      </p>
      <p className="flex items-start gap-1.5 text-xs text-fg">
        <MapPin className="mt-0.5 size-3 shrink-0 text-danger" />
        <span className={compact ? "truncate" : ""}>{to ?? "—"}</span>
      </p>
    </div>
  );
}

export function VehicleIcon({ type, className = "size-4" }: { type?: string; className?: string }) {
  if (!type) return null;
  return type === "bike" ? <Bike className={className} /> : <Car className={className} />;
}

export function VehicleTag({ type }: { type?: string }) {
  if (!type) return <span className="text-subtle">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-muted">
      <VehicleIcon type={type} className="size-3.5" />
      {type}
    </span>
  );
}
