"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MousePointerClick, Plus, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateOnly, pick, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Field, Input, Skeleton, StatusBadge, Switch, Textarea } from "@/components/ui/primitives";
import { Tabs } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { MapView, type MapPolygon } from "@/components/map-view";

const PALETTE = ["#5b4bf5", "#12805c", "#d97706", "#1d63c9", "#c8293a", "#0d9488"];

/** Extracts polygon rings from a GeoJSON Polygon / MultiPolygon / Feature. */
function ringsOf(boundary: unknown): number[][][] {
  const g = (pick<AnyRecord>(boundary, "geometry") ?? boundary) as AnyRecord | undefined;
  if (!g) return [];
  if (g.type === "Polygon" && Array.isArray(g.coordinates)) return g.coordinates as number[][][];
  if (g.type === "MultiPolygon" && Array.isArray(g.coordinates)) return (g.coordinates as number[][][][]).flat();
  return [];
}

function validatePolygon(text: string): { ok: true; value: AnyRecord } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "Not valid JSON." };
  }
  const g = parsed as AnyRecord;
  if (g?.type !== "Polygon" || !Array.isArray(g.coordinates)) return { ok: false, error: 'Must be a GeoJSON object with "type": "Polygon".' };
  const ring = (g.coordinates as unknown[])[0];
  if (!Array.isArray(ring) || ring.length < 4) return { ok: false, error: "Outer ring needs at least 4 positions (closed)." };
  const first = ring[0] as number[];
  const last = ring[ring.length - 1] as number[];
  if (first[0] !== last[0] || first[1] !== last[1]) return { ok: false, error: "Ring must be closed (first point = last point)." };
  for (const pt of ring as number[][]) {
    if (!Array.isArray(pt) || pt.length < 2 || Math.abs(pt[0]) > 180 || Math.abs(pt[1]) > 90)
      return { ok: false, error: "Positions must be [lng, lat] within valid ranges." };
  }
  return { ok: true, value: g };
}

function CreateZoneModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [mode, setMode] = useState<"draw" | "geojson">("draw");
  const [points, setPoints] = useState<[number, number][]>([]); // [lng, lat]
  const [geojson, setGeojson] = useState("");

  const drawn = points.length >= 3 ? { type: "Polygon", coordinates: [[...points, points[0]]] } : null;
  const parsed = mode === "geojson" && geojson.trim() ? validatePolygon(geojson) : null;
  const boundary = mode === "draw" ? drawn : parsed?.ok ? parsed.value : null;
  const valid = name.trim().length >= 2 && Boolean(boundary);

  const previewPolys: MapPolygon[] = useMemo(
    () => (boundary ? [{ id: "new", rings: ringsOf(boundary), color: "#5b4bf5" }] : []),
    [boundary],
  );

  const create = useMutation({
    mutationFn: () => api.post("zones", { name: name.trim(), boundary, isActive }),
    onSuccess: () => {
      toast.success("Zone created", { description: name });
      qc.invalidateQueries({ queryKey: ["zones"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't create zone", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="New service zone"
      description="Zones define where rides can be requested and can carry their own pricing."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={create.isPending} onClick={() => create.mutate()}>
            Create zone
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Zone name">
            <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kathmandu Valley" />
          </Field>
          <Field label="Active">
            <div className="flex h-9 items-center">
              <Switch checked={isActive} onChange={setIsActive} label="Active" />
            </div>
          </Field>
        </div>
        <Tabs
          value={mode}
          onChange={setMode}
          options={[
            { value: "draw", label: "Draw on map" },
            { value: "geojson", label: "Paste GeoJSON" },
          ]}
        />
        {mode === "draw" ? (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <MousePointerClick className="size-3.5" /> Click the map to add vertices ({points.length} placed, min 3)
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={!points.length} onClick={() => setPoints((p) => p.slice(0, -1))} icon={<Undo2 className="size-3.5" />}>
                  Undo
                </Button>
                <Button size="sm" variant="ghost" disabled={!points.length} onClick={() => setPoints([])} icon={<Trash2 className="size-3.5" />}>
                  Clear
                </Button>
              </span>
            </div>
            <MapView
              className="h-80"
              polygons={previewPolys}
              markers={points.map(([lng, lat], i) => ({ id: String(i), lat, lng, color: "#5b4bf5" }))}
              fit={false}
              onMapClick={(lat, lng) => setPoints((p) => [...p, [Number(lng.toFixed(6)), Number(lat.toFixed(6))]])}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <Field
              label="Boundary (GeoJSON Polygon, [lng, lat] order)"
              error={parsed && !parsed.ok ? parsed.error : undefined}
            >
              <Textarea
                rows={7}
                className="font-mono text-xs"
                value={geojson}
                onChange={(e) => setGeojson(e.target.value)}
                placeholder='{"type":"Polygon","coordinates":[[[85.28,27.67],[85.37,27.67],[85.37,27.75],[85.28,27.75],[85.28,27.67]]]}'
              />
            </Field>
            {previewPolys.length > 0 && <MapView className="h-56" polygons={previewPolys} />}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function ZonesView() {
  const [creating, setCreating] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["zones"], queryFn: async () => findRows((await api.get("zones")).data) });

  const zones = useMemo(() => q.data ?? [], [q.data]);
  const polygons: MapPolygon[] = useMemo(
    () =>
      zones.map((z, i) => ({
        id: str(z, "id") ?? String(i),
        rings: ringsOf(pick(z, "boundary", "geometry", "polygon")),
        color: PALETTE[i % PALETTE.length],
        label: str(z, "name"),
      })),
    [zones],
  );
  const shown = hover ? polygons.filter((p) => p.id === hover) : polygons;

  return (
    <>
      <PageHeader
        title="Service zones"
        description="Geographic areas where Magic Ride operates."
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            New zone
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <CardHeader title="Zones" description={q.data ? `${zones.length} configured` : undefined} />
          {q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.isLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : zones.length === 0 ? (
            <EmptyState title="No zones yet" description="Create your first service area." />
          ) : (
            <ul className="divide-y divide-border">
              {zones.map((z, i) => {
                const id = str(z, "id") ?? String(i);
                const active = pick(z, "isActive", "active");
                return (
                  <li
                    key={id}
                    onMouseEnter={() => setHover(id)}
                    onMouseLeave={() => setHover(null)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2/60"
                  >
                    <span className="size-3 shrink-0 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{str(z, "name") ?? "Unnamed zone"}</p>
                      <p className="text-xs text-muted">Created {dateOnly(str(z, "createdAt"))}</p>
                    </div>
                    <StatusBadge status={active === false ? "disabled" : "active"} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="overflow-hidden">
          <MapView polygons={shown} className="h-[calc(100vh-220px)] min-h-[420px] rounded-none" fitKey={`${hover ?? "all"}-${polygons.length}`} />
        </Card>
      </div>
      {creating && <CreateZoneModal onClose={() => setCreating(false)} />}
    </>
  );
}
