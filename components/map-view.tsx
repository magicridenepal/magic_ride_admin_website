"use client";

import "leaflet/dist/leaflet.css";
import type * as L from "leaflet";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cx } from "./ui/primitives";
import { LogoLoader } from "./ui/logo-spinner";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  color?: string;
  /** HTML (escaped by caller) shown in a popup on click. */
  popup?: string;
  tooltip?: string;
  pulse?: boolean;
}

export interface MapPolygon {
  id: string;
  /** Rings in GeoJSON order: [[lng, lat], ...] */
  rings: number[][][];
  color?: string;
  label?: string;
}

// Whole-country view until there is data to fit to (no default city).
const NEPAL: [number, number] = [28.3949, 84.124];
const NEPAL_ZOOM = 7;

export function escapeHtml(s: string | undefined | null): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export interface MapViewProps {
  markers?: MapMarker[];
  polygons?: MapPolygon[];
  line?: [number, number][];
  className?: string;
  /** Fit bounds to content. Only re-fits when `fitKey` changes (so polling doesn't reset the view). */
  fit?: boolean;
  fitKey?: string;
  onMapClick?: (lat: number, lng: number) => void;
}

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
// Advanced markers need a Map ID; Google's demo ID is fine for development.
const GOOGLE_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
const MAP_CLASS = "relative z-0 h-80 w-full overflow-hidden rounded-xl";

// Google refuses a key on web addresses its owner didn't allow, and only says so after the map was made.
// Every map on the page then switches to the free one.
let googleRefused = false;
const refusedListeners = new Set<() => void>();
function refuseGoogle() {
  googleRefused = true;
  refusedListeners.forEach((tell) => tell());
}
const onGoogleRefused = (tell: () => void) => {
  refusedListeners.add(tell);
  return () => void refusedListeners.delete(tell);
};

/** Google Maps when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set and works here, otherwise free Leaflet/OSM tiles. */
export function MapView(props: MapViewProps) {
  const refused = useSyncExternalStore(onGoogleRefused, () => googleRefused, () => false);
  return GOOGLE_MAPS_KEY && !refused ? <GoogleMapView {...props} /> : <LeafletMapView {...props} />;
}

/**
 * Thin imperative wrapper around Leaflet. Leaflet touches `window`, so it's loaded lazily.
 * Markers/polygons are diffed by replacing the layer group on every change, which is cheap at
 * the scale of an admin console (hundreds of points).
 */
function LeafletMapView({
  markers = [],
  polygons = [],
  line,
  className,
  fit = true,
  fitKey,
  onMapClick,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const lastFit = useRef<string | undefined>(undefined);
  const clickRef = useRef(onMapClick);
  useEffect(() => {
    clickRef.current = onMapClick;
  }, [onMapClick]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = leaflet;
      const map = leaflet.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView(NEPAL, NEPAL_ZOOM);
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(map);
      map.on("click", (e: L.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
      layerRef.current = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      // Trigger a render pass of layers now that the map exists.
      containerRef.current.dispatchEvent(new Event("mr-map-ready"));
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      lastFit.current = undefined;
    };
  }, []);

  // Draw layers whenever data changes.
  useEffect(() => {
    const draw = () => {
      const leaflet = leafletRef.current;
      const map = mapRef.current;
      const group = layerRef.current;
      if (!leaflet || !map || !group) return;
      group.clearLayers();
      const bounds: [number, number][] = [];

      for (const p of polygons) {
        const latlngs = p.rings.map((ring) => ring.map(([lng, lat]) => [lat, lng] as [number, number]));
        const poly = leaflet.polygon(latlngs, {
          color: p.color ?? "#2456c7",
          weight: 2,
          fillOpacity: 0.12,
        });
        if (p.label) poly.bindTooltip(escapeHtml(p.label), { sticky: true });
        poly.addTo(group);
        latlngs.flat().forEach((ll) => bounds.push(ll));
      }

      if (line && line.length > 1) {
        leaflet.polyline(line, { color: "#2456c7", weight: 4, opacity: 0.8, dashArray: "2 8" }).addTo(group);
        line.forEach((ll) => bounds.push(ll));
      }

      for (const m of markers) {
        const icon = leaflet.divIcon({
          className: "",
          html: `<div class="mr-driver-pin${m.pulse ? " pulse-danger" : ""}" style="background:${m.color ?? "#2456c7"}"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const mk = leaflet.marker([m.lat, m.lng], { icon });
        if (m.popup) mk.bindPopup(m.popup);
        if (m.tooltip) mk.bindTooltip(escapeHtml(m.tooltip));
        mk.addTo(group);
        bounds.push([m.lat, m.lng]);
      }

      const key = fitKey ?? JSON.stringify(bounds);
      if (fit && bounds.length && lastFit.current !== key) {
        lastFit.current = key;
        if (bounds.length === 1) map.setView(bounds[0], 15);
        else map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
      }
    };
    draw();
    const el = containerRef.current;
    el?.addEventListener("mr-map-ready", draw);
    return () => el?.removeEventListener("mr-map-ready", draw);
  }, [markers, polygons, line, fit, fitKey]);

  return <div ref={containerRef} className={cx(MAP_CLASS, className)} />;
}

// ─── Google Maps ────────────────────────────────────────────────────────────

let googleMapsPromise: Promise<void> | null = null;

/** Load the Maps JavaScript API once per page. */
function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (typeof window.google !== "undefined" && window.google.maps) return Promise.resolve();
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise<void>((resolve, reject) => {
      const cb = "__mrGoogleMapsReady";
      const w = window as unknown as Record<string, () => void>;
      w[cb] = () => resolve();
      w.gm_authFailure = refuseGoogle; // Google calls this name when it refuses the key
      const script = document.createElement("script");
      script.src =
        `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY!)}` +
        `&v=weekly&loading=async&callback=${cb}`;
      script.async = true;
      script.onerror = () => {
        googleMapsPromise = null;
        reject(new Error("Google Maps failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return googleMapsPromise;
}

function GoogleMapView({
  markers = [],
  polygons = [],
  line,
  className,
  fit = true,
  fitKey,
  onMapClick,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<{ remove: () => void }[]>([]);
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const lastFit = useRef<string | undefined>(undefined);
  const clickRef = useRef(onMapClick);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    clickRef.current = onMapClick;
  }, [onMapClick]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(async () => {
        await Promise.all([google.maps.importLibrary("maps"), google.maps.importLibrary("marker")]);
        if (cancelled || !containerRef.current || mapRef.current) return;
        // A fresh element each time: Google can't reuse one that already held a map
        const el = document.createElement("div");
        el.className = "size-full";
        containerRef.current.replaceChildren(el);
        const map = new google.maps.Map(el, {
          center: { lat: NEPAL[0], lng: NEPAL[1] },
          zoom: NEPAL_ZOOM,
          mapId: GOOGLE_MAP_ID,
          clickableIcons: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
        });
        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (e.latLng) clickRef.current?.(e.latLng.lat(), e.latLng.lng());
        });
        infoRef.current = new google.maps.InfoWindow();
        mapRef.current = map;
        setReady(true);
      })
      .catch(refuseGoogle);
    return () => {
      cancelled = true;
      overlaysRef.current.forEach((o) => o.remove());
      overlaysRef.current = [];
      mapRef.current = null;
      lastFit.current = undefined;
      setReady(false); // coming back to this page makes a new map
    };
  }, []);

  // Draw overlays whenever data changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    overlaysRef.current.forEach((o) => o.remove());
    overlaysRef.current = [];
    const info = infoRef.current!;
    const bounds = new google.maps.LatLngBounds();
    let count = 0;
    const extend = (lat: number, lng: number) => {
      bounds.extend({ lat, lng });
      count++;
    };
    const forwardClick = (e: google.maps.MapMouseEvent) => {
      if (e.latLng) clickRef.current?.(e.latLng.lat(), e.latLng.lng());
    };

    for (const p of polygons) {
      const paths = p.rings.map((ring) => ring.map(([lng, lat]) => ({ lat, lng })));
      const color = p.color ?? "#2456c7";
      const poly = new google.maps.Polygon({
        map,
        paths,
        strokeColor: color,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.12,
      });
      // Clicks inside a zone still reach the map (zone drawing adds points there).
      poly.addListener("click", forwardClick);
      if (p.label) {
        poly.addListener("mouseover", (e: google.maps.MapMouseEvent) => {
          info.setContent(escapeHtml(p.label));
          info.setPosition(e.latLng);
          info.open({ map });
        });
        poly.addListener("mouseout", () => info.close());
      }
      overlaysRef.current.push({ remove: () => poly.setMap(null) });
      paths.flat().forEach((ll) => extend(ll.lat, ll.lng));
    }

    if (line && line.length > 1) {
      const path = line.map(([lat, lng]) => ({ lat, lng }));
      const polyline = new google.maps.Polyline({
        map,
        path,
        strokeOpacity: 0,
        icons: [
          {
            icon: { path: "M 0,-1 0,1", strokeOpacity: 0.8, strokeColor: "#2456c7", strokeWeight: 4, scale: 3 },
            offset: "0",
            repeat: "14px",
          },
        ],
      });
      overlaysRef.current.push({ remove: () => polyline.setMap(null) });
      path.forEach((ll) => extend(ll.lat, ll.lng));
    }

    for (const m of markers) {
      const pin = document.createElement("div");
      pin.className = `mr-driver-pin${m.pulse ? " pulse-danger" : ""}`;
      pin.style.background = m.color ?? "#2456c7";
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: m.lat, lng: m.lng },
        content: pin,
        title: m.tooltip ?? "",
        gmpClickable: !!m.popup,
      });
      if (m.popup) {
        marker.addListener("gmp-click", () => {
          info.setContent(m.popup!);
          info.open({ map, anchor: marker });
        });
      }
      overlaysRef.current.push({ remove: () => (marker.map = null) });
      extend(m.lat, m.lng);
    }

    const key = fitKey ?? JSON.stringify(bounds.toJSON());
    if (fit && count && lastFit.current !== key) {
      lastFit.current = key;
      if (count === 1) {
        map.setCenter(bounds.getCenter());
        map.setZoom(15);
      } else {
        map.fitBounds(bounds, 32);
        google.maps.event.addListenerOnce(map, "idle", () => {
          if ((map.getZoom() ?? 0) > 16) map.setZoom(16);
        });
      }
    }
  }, [ready, markers, polygons, line, fit, fitKey]);

  return (
    <div className={cx(MAP_CLASS, className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-surface-2">
          <LogoLoader label="Loading map…" size={48} />
        </div>
      )}
    </div>
  );
}
