"use client";

import { Bike, Car } from "lucide-react";
import { money } from "@/lib/format";
import { rideMap, rideTypeLabel } from "@/lib/mappers";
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
      <Avatar name={name} src={avatar} size={size} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-fg">{name ?? <span className="font-normal text-muted">No name given</span>}</p>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** Pickup and drop-off joined by a line, the way a route is drawn on a ticket. */
export function RouteCell({ from, to, compact }: { from?: string; to?: string; compact?: boolean }) {
  const text = compact ? "truncate" : "text-sm";
  return (
    <div className={compact ? "max-w-[260px] text-[13px] leading-5" : "space-y-3"}>
      <p className="relative flex min-w-0 items-center gap-2.5">
        <span className="size-2 shrink-0 rounded-full border-2 border-success" aria-label="From" />
        <span className={`absolute left-[3.5px] top-1/2 mt-1 w-px bg-border-strong ${compact ? "h-3" : "h-6"}`} aria-hidden />
        <span className={text}>{from ?? "—"}</span>
      </p>
      <p className="flex min-w-0 items-center gap-2.5">
        <span className="size-2 shrink-0 bg-danger" aria-label="To" />
        <span className={text}>{to ?? "—"}</span>
      </p>
    </div>
  );
}

/** Final price, or the quoted price ("about") while the ride has none yet. */
export function RidePrice({ ride }: { ride: unknown }) {
  const total = rideMap.total(ride);
  const quote = rideMap.estimate(ride);
  if (total !== undefined) return <span className="tabular whitespace-nowrap font-medium">{money(total)}</span>;
  if (quote === undefined) return <span className="text-subtle">—</span>;
  return (
    <span className="tabular whitespace-nowrap text-muted" title="Price shown to the rider when booking. The ride has no final price.">
      about {money(quote, { decimals: false })}
    </span>
  );
}

export function VehicleIcon({ type, className = "size-4" }: { type?: string; className?: string }) {
  if (!type) return null;
  return type === "bike" ? <Bike className={className} /> : <Car className={className} />;
}

export function VehicleTag({ type }: { type?: string }) {
  if (!type) return <span className="text-subtle">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle text-[13px] text-muted">
      <VehicleIcon type={type} className="size-3.5" />
      {rideTypeLabel(type)}
    </span>
  );
}
