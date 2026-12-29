"use client";

import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { MapView } from "@/components/map-view";
import { Field, Input } from "@/components/ui/primitives";

export interface PickedPlace {
  address: string;
  spot: { lat: number; lng: number } | null;
}
interface Found {
  placeId: string;
  primaryText: string | null;
  secondaryText: string | null;
}

/** An address and its spot: type to search, or click the map. */
export function PlaceField({
  label,
  value,
  onChange,
  near,
  errors,
}: {
  label: string;
  value: PickedPlace;
  onChange: (update: (v: PickedPlace) => PickedPlace) => void;
  /** Shown on the map, and places close to it come first. */
  near?: { id: string; lat: number; lng: number; name: string };
  errors: { address?: string; spot?: string };
}) {
  const [typed, setTyped] = useState("");
  const [moves, setMoves] = useState(0); // the map only moves for a searched place, never under a click
  const filled = useRef(""); // an address we filled in ourselves may be replaced, a typed one not
  const search = useDebounced(typed.trim(), 400);
  const found = useQuery({
    queryKey: ["place-search", search, near?.id],
    queryFn: async () => (await api.get<Found[]>("places/search", { q: search, lat: near?.lat, lng: near?.lng })).data,
    enabled: search.length >= 3,
    staleTime: 5 * 60_000,
    retry: false,
  }).data;

  const choose = async (p: Found) => {
    setTyped("");
    try {
      const d = (await api.get<{ lat: number; lng: number; address: string | null }>(`places/${encodeURIComponent(p.placeId)}`)).data;
      const [name, area] = [p.primaryText ?? "", p.secondaryText ?? ""];
      const address = (area.startsWith(name) ? area : [name, area].filter(Boolean).join(", ")) || d.address || "";
      onChange(() => ({ address, spot: { lat: d.lat, lng: d.lng } }));
      setMoves((n) => n + 1);
    } catch (e) {
      toast.error("Place not found", { description: `${(e as Error).message} Click the map instead.` });
    }
  };
  const click = async (lat: number, lng: number) => {
    const spot = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    onChange((v) => ({ ...v, spot }));
    const d = await api.get<{ address: string; source: string }>("places/reverse", spot).then((r) => r.data, () => null);
    if (!d || d.source === "fallback") return; // no address known here, staff type it
    onChange((v) => {
      if (v.spot !== spot || (v.address.trim() && v.address !== filled.current)) return v;
      filled.current = d.address;
      return { ...v, address: d.address };
    });
  };

  return (
    <div>
      <Field label={label} hint="Type to search, or write the address and click the spot on the map" error={errors.address}>
        <Input
          maxLength={300}
          value={value.address}
          onChange={(e) => {
            const address = e.target.value;
            setTyped(address);
            onChange((v) => ({ ...v, address }));
          }}
        />
      </Field>
      {!!typed.trim() && !!found?.length && (
        <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
          {found.slice(0, 5).map((p) => (
            <li key={p.placeId}>
              <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2" onClick={() => void choose(p)}>
                {p.primaryText}
                {p.secondaryText && <span className="block text-xs text-muted">{p.secondaryText}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <MapView
        className="mt-3 h-64"
        markers={[
          ...(near ? [{ id: "near", lat: near.lat, lng: near.lng, color: "#17784f", tooltip: near.name }] : []),
          ...(value.spot ? [{ id: "spot", ...value.spot, color: "#c42b2b", tooltip: label }] : []),
        ]}
        fitKey={`${near?.id ?? ""}-${moves}`}
        onMapClick={(lat, lng) => void click(lat, lng)}
      />
      {errors.spot && <p className="mt-1.5 text-xs text-danger">{errors.spot}</p>}
    </div>
  );
}
