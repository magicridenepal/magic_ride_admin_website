"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MousePointerClick, Plus, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateOnly, pick, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, CardHeader, Field, Input, Badge, Switch, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { MapView, type MapPolygon } from "@/components/map-view";

const PALETTE = ["#2563eb", "#12805c", "#d97706", "#c8293a", "#0d9488", "#6b7280"];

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
    return { ok: false, error: "This code is not valid. Check you copied all of it." };
  }
  const g = parsed as AnyRecord;
  if (g?.type !== "Polygon" || !Array.isArray(g.coordinates)) return { ok: false, error: "This must be an area shape (Polygon). Ask the tech team for help." };
  const ring = (g.coordinates as unknown[])[0];
  if (!Array.isArray(ring) || ring.length < 4) return { ok: false, error: "The shape needs at least 3 corners." };
  const first = ring[0] as number[];
  const last = ring[ring.length - 1] as number[];
  if (first[0] !== last[0] || first[1] !== last[1]) return { ok: false, error: "The first and last points must be the same, so the shape is closed." };
  for (const pt of ring as number[][]) {
    if (!Array.isArray(pt) || pt.length < 2 || Math.abs(pt[0]) > 180 || Math.abs(pt[1]) > 90)
      return { ok: false, error: "Some points are not real map positions." };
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
    () => (boundary ? [{ id: "new", rings: ringsOf(boundary), color: "#2563eb" }] : []),
    [boundary],
  );

  const create = useMutation({
    mutationFn: () => api.post("zones", { name: name.trim(), boundary, isActive }),
    onSuccess: () => {
      toast.success("Area created", { description: name });
      qc.invalidateQueries({ queryKey: ["zones"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Couldn't create the area", { description: e.message }),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="New area"
      description="An area is a part of the map, like a city. You can give an area its own prices."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={create.isPending} onClick={() => create.mutate()}>
            Create area
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Area name">
            <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kathmandu Valley" />
          </Field>
          <Field label="In use">
            <div className="flex h-9 items-center">
              <Switch checked={isActive} onChange={setIsActive} label="In use" />
            </div>
          </Field>
        </div>
        <Tabs
          value={mode}
          onChange={setMode}
          options={[
            { value: "draw", label: "Draw on the map" },
            { value: "geojson", label: "Paste map code (advanced)" },
          ]}
        />
        {mode === "draw" ? (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <MousePointerClick className="size-3.5" /> Click the map to mark each corner of the area ({points.length} so far, at least 3)
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={!points.length} onClick={() => setPoints((p) => p.slice(0, -1))} icon={<Undo2 className="size-3.5" />}>
                  Remove last point
                </Button>
                <Button size="sm" variant="ghost" disabled={!points.length} onClick={() => setPoints([])} icon={<Trash2 className="size-3.5" />}>
                  Start again
                </Button>
              </span>
            </div>
            <MapView
              className="h-80"
              polygons={previewPolys}
              markers={points.map(([lng, lat], i) => ({ id: String(i), lat, lng, color: "#2563eb" }))}
              fit={false}
              onMapClick={(lat, lng) => setPoints((p) => [...p, [Number(lng.toFixed(6)), Number(lat.toFixed(6))]])}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <Field
              label="Map code (GeoJSON). Only if the tech team gave you one"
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

function DeleteZoneModal({ zone, onClose }: { zone: { id: string; name: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => api.delete(`zones/${zone.id}`),
    onSuccess: () => {
      toast.success("Area deleted", { description: zone.name });
      qc.invalidateQueries({ queryKey: ["zones"] });
      qc.invalidateQueries({ queryKey: ["pricing"] });
      onClose();
    },
    onError: (e: Error) => toast.error("Not deleted", { description: e.message }),
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Delete ${zone.name}?`}
      footer={
        <>
          <Button onClick={onClose}>Keep it</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>Delete area</Button>
        </>
      }
    >
      <p className="text-sm text-muted">If this area has its own prices, they are deleted too. Rides there keep working and use your normal prices.</p>
    </Modal>
  );
}

export function ZonesView() {
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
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
        title="Areas"
        description="Parts of the map, like cities, that can have their own prices. Rides work everywhere, even outside these areas."
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            New area
          </Button>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <CardHeader title={q.data ? `${zones.length} ${zones.length === 1 ? "area" : "areas"}` : "Areas"} />
          {q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : q.isLoading ? (
            <LogoLoader label="Loading…" />
          ) : zones.length === 0 ? (
            <EmptyState title="No areas yet" description="You only need areas if a city should have different prices." />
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
                      <p className="truncate text-sm font-medium">{str(z, "name") ?? "Area with no name"}</p>
                      <p className="text-xs text-muted">Created {dateOnly(str(z, "createdAt"))}</p>
                    </div>
                    <Badge tone={active === false ? "neutral" : "success"} dot>{active === false ? "Not used" : "In use"}</Badge>
                    <button
                      type="button"
                      onClick={() => setDeleting({ id, name: str(z, "name") ?? "this area" })}
                      className="rounded-md p-1.5 text-subtle hover:bg-surface-2 hover:text-danger"
                      aria-label={`Delete ${str(z, "name") ?? "area"}`}
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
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
      {deleting && <DeleteZoneModal zone={deleting} onClose={() => setDeleting(null)} />}
      {creating && <CreateZoneModal onClose={() => setCreating(false)} />}
    </>
  );
}
