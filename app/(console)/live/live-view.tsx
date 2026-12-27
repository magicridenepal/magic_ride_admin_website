"use client";

import { useQuery } from "@tanstack/react-query";
import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, toPage, type AnyRecord } from "@/lib/api";
import { relativeTime, str } from "@/lib/format";
import { latLng } from "@/lib/mappers";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, cx } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { escapeHtml, MapView, type MapMarker } from "@/components/map-view";
import { RIDE_TYPES, rideTypeLabel, type RideType } from "@/lib/mappers";
import { PersonCell, VehicleTag } from "@/components/entities";

interface LiveDriver {
  id: string;
  name?: string;
  phone?: string;
  vehicleType?: string;
  state?: string;
  lat: number;
  lng: number;
  updatedAt?: string;
  busy: boolean;
}

function normalize(raw: AnyRecord): LiveDriver | null {
  const pos = latLng(raw) ?? latLng(raw.location) ?? latLng(raw.position) ?? latLng(raw.lastLocation);
  const id = str(raw, "driverId", "id", "driver.id");
  if (!pos || !id) return null;
  const state = str(raw, "status", "state", "availability");
  return {
    id,
    ...pos,
    name: str(raw, "fullName", "name", "driver.fullName", "user.fullName"),
    phone: str(raw, "phone", "driver.phone"),
    vehicleType: str(raw, "vehicleType", "vehicle.vehicleType"),
    state,
    updatedAt: str(raw, "updatedAt", "ts", "lastSeenAt", "location.ts"),
    busy: Boolean(str(raw, "rideId", "activeRideId")) || /trip|busy|ride|engaged/i.test(state ?? ""),
  };
}

export function LiveView() {
  const [paused, setPaused] = useState(false);
  const [vehicle, setVehicle] = useState<"all" | RideType>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["live-drivers"],
    queryFn: async () => {
      const page = toPage<AnyRecord>(await api.get("live/drivers"));
      return page.items.map(normalize).filter((d): d is LiveDriver => d !== null);
    },
    refetchInterval: paused ? false : 10_000,
  });

  const drivers = useMemo(
    () => (q.data ?? []).filter((d) => vehicle === "all" || d.vehicleType === vehicle),
    [q.data, vehicle],
  );
  const busy = drivers.filter((d) => d.busy).length;

  const markers: MapMarker[] = useMemo(
    () =>
      drivers.map((d) => ({
        id: d.id,
        lat: d.lat,
        lng: d.lng,
        color: d.busy ? "#2456c7" : "#17784f",
        tooltip: d.name ?? d.phone ?? d.id,
        popup: `<b>${escapeHtml(d.name ?? "Driver")}</b><br/>${escapeHtml(d.phone ?? "")}<br/>${escapeHtml(rideTypeLabel(d.vehicleType ?? ""))}, ${d.busy ? "on a trip" : "free"}<br/><a href="/drivers/${encodeURIComponent(d.id)}">Open driver</a>`,
      })),
    [drivers],
  );
  const shownMarkers = selected ? markers.filter((m) => m.id === selected) : markers;

  return (
    <>
      <PageHeader
        title={
          "Live map"
        }
        description={paused ? "Paused. Press Resume to keep the map moving." : "Where online drivers are right now. The map updates every 10 seconds."}
        actions={
          <>
            <Tabs
              value={vehicle}
              onChange={setVehicle}
              options={[
                { value: "all", label: "All vehicles" },
                ...RIDE_TYPES.map((t) => ({ value: t, label: rideTypeLabel(t) })),
              ]}
            />
            <Button size="sm" onClick={() => setPaused((p) => !p)} icon={paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}>
              {paused ? "Resume" : "Pause"}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="order-2 overflow-hidden xl:order-1">
          {q.data && (
            <p className="border-b border-border px-4 py-3 text-sm text-muted">
              <span className="font-semibold text-fg">{drivers.length} online</span>: {drivers.length - busy} free, {busy} on a trip
            </p>
          )}
          {q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.isLoading ? (
            <LogoLoader label="Loading…" />
          ) : drivers.length === 0 ? (
            <EmptyState title="No drivers online" description="Drivers show up here as soon as they press Go online in the driver app." />
          ) : (
            <ul className="scroll-thin max-h-[calc(100vh-230px)] min-h-40 divide-y divide-border overflow-y-auto">
              {drivers.map((d) => (
                <li
                  key={d.id}
                  onMouseEnter={() => setSelected(d.id)}
                  onMouseLeave={() => setSelected(null)}
                  className={cx("flex items-center justify-between gap-2 px-4 py-3", selected === d.id && "bg-surface-2/70")}
                >
                  <Link href={`/drivers/${d.id}`} className="min-w-0">
                    <PersonCell name={d.name} sub={d.phone ?? (d.updatedAt ? relativeTime(d.updatedAt) : undefined)} size={28} />
                  </Link>
                  <div className="flex flex-col items-end gap-1">
                    <VehicleTag type={d.vehicleType} />
                    <span className={cx("text-xs font-medium", d.busy ? "text-info" : "text-success")}>{d.busy ? "On a trip" : "Free"}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="order-1 overflow-hidden xl:order-2">
          <MapView markers={shownMarkers} className="h-[calc(100vh-230px)] min-h-[420px] rounded-none" fitKey={`${vehicle}-${selected ?? ""}`} />
          <div className="flex gap-4 border-t border-border px-4 py-2.5 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#17784f]" /> Free, waiting for a ride
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#2456c7]" /> On a trip
            </span>
          </div>
        </Card>
      </div>
    </>
  );
}
