"use client";

import { useQuery } from "@tanstack/react-query";
import { Pause, Play, Radio } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, toPage, type AnyRecord } from "@/lib/api";
import { relativeTime, str } from "@/lib/format";
import { latLng } from "@/lib/mappers";
import { EmptyState, ErrorState, PageHeader, StatCard } from "@/components/ui/feedback";
import { Button, Card, cx, StatusBadge } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { escapeHtml, MapView, type MapMarker } from "@/components/map-view";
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
  const [vehicle, setVehicle] = useState<"all" | "bike" | "car">("all");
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
        color: d.busy ? "#1d63c9" : "#12805c",
        tooltip: d.name ?? d.phone ?? d.id,
        popup: `<b>${escapeHtml(d.name ?? "Driver")}</b><br/>${escapeHtml(d.phone ?? "")}<br/>${escapeHtml(d.vehicleType ?? "")} · ${escapeHtml(d.state ?? "")}<br/><a href="/drivers/${encodeURIComponent(d.id)}">Open profile →</a>`,
      })),
    [drivers],
  );
  const shownMarkers = selected ? markers.filter((m) => m.id === selected) : markers;

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            Live map
            {!paused && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                <span className="size-1.5 animate-pulse rounded-full bg-success" /> Live
              </span>
            )}
          </span>
        }
        description="Online drivers and their last reported positions, refreshed every 10 seconds."
        actions={
          <>
            <Tabs
              value={vehicle}
              onChange={setVehicle}
              options={[
                { value: "all", label: "All" },
                { value: "bike", label: "Bikes" },
                { value: "car", label: "Cars" },
              ]}
            />
            <Button size="sm" onClick={() => setPaused((p) => !p)} icon={paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}>
              {paused ? "Resume" : "Pause"}
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Online drivers" value={drivers.length} loading={q.isLoading} icon={<Radio className="size-4" />} />
        <StatCard label="Available" value={drivers.length - busy} loading={q.isLoading} tone="success" />
        <StatCard label="On a trip" value={busy} loading={q.isLoading} tone="info" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="order-2 overflow-hidden xl:order-1">
          {q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.isLoading ? (
            <LogoLoader label="Finding online drivers…" />
          ) : drivers.length === 0 ? (
            <EmptyState title="No drivers online" description="Drivers appear here when they go online in the driver app." />
          ) : (
            <ul className="scroll-thin max-h-[calc(100vh-320px)] min-h-40 divide-y divide-border overflow-y-auto">
              {drivers.map((d) => (
                <li
                  key={d.id}
                  onMouseEnter={() => setSelected(d.id)}
                  onMouseLeave={() => setSelected(null)}
                  className={cx("flex items-center justify-between gap-2 px-4 py-3", selected === d.id && "bg-surface-2/70")}
                >
                  <Link href={`/drivers/${d.id}`} className="min-w-0">
                    <PersonCell name={d.name} sub={d.phone ?? relativeTime(d.updatedAt)} size={28} />
                  </Link>
                  <div className="flex flex-col items-end gap-1">
                    <VehicleTag type={d.vehicleType} />
                    <StatusBadge status={d.busy ? "on_trip" : d.state ?? "online"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="order-1 overflow-hidden xl:order-2">
          <MapView markers={shownMarkers} className="h-[calc(100vh-320px)] min-h-[420px] rounded-none" fitKey={`${vehicle}-${selected ?? ""}`} />
          <div className="flex gap-4 border-t border-border px-4 py-2.5 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#12805c]" /> Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#1d63c9]" /> On trip
            </span>
          </div>
        </Card>
      </div>
    </>
  );
}
