"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, MapPin, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { useCursorList } from "@/lib/hooks";
import { dateTime, num, relativeTime, str } from "@/lib/format";
import { CursorPager } from "@/components/ui/data-table";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, cx, StatusBadge } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { escapeHtml, MapView, type MapMarker } from "@/components/map-view";

type Status = "open" | "added" | "dismissed";

const place = {
  id: (p: AnyRecord) => str(p, "id")!,
  name: (p: AnyRecord) => str(p, "name") ?? "Unnamed place",
  address: (p: AnyRecord) => str(p, "address"),
  note: (p: AnyRecord) => str(p, "note"),
  status: (p: AnyRecord) => str(p, "status") ?? "open",
  lat: (p: AnyRecord) => num(p, "location.lat", "lat"),
  lng: (p: AnyRecord) => num(p, "location.lng", "lng"),
  createdAt: (p: AnyRecord) => str(p, "createdAt"),
};

const STATUS_COLOR: Record<string, string> = { open: "#e58a00", added: "#12805c", dismissed: "#8a8fa3" };

/** Places riders could not find in search and pinned on the map (POST /places/reports). */
export function PlacesView() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status | "all">("open");
  // A notification opens this page on one of them, whatever has been done about it since
  const placeId = useSearchParams().get("place");
  const [opened, setOpened] = useState<string | null>(null);
  if (placeId !== opened) {
    setOpened(placeId);
    if (placeId) setStatus("all");
  }
  const [focused, setFocused] = useState<string | null>(null);
  const list = useCursorList<AnyRecord>("place-reports", { status: status === "all" ? "" : status }, { limit: 50 });
  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const openedIsShown = !!placeId && items.some((p) => place.id(p) === placeId);
  useEffect(() => {
    if (openedIsShown) document.getElementById("opened-item")?.scrollIntoView({ block: "nearest" });
  }, [openedIsShown, placeId]);

  const markers: MapMarker[] = useMemo(
    () =>
      items
        .filter((p) => place.lat(p) !== undefined && place.lng(p) !== undefined)
        .map((p) => ({
          id: place.id(p),
          lat: place.lat(p)!,
          lng: place.lng(p)!,
          color: STATUS_COLOR[place.status(p)] ?? "#2563eb",
          popup: `<b>${escapeHtml(place.name(p))}</b>${place.address(p) ? `<br/>${escapeHtml(place.address(p))}` : ""}`,
        })),
    [items],
  );
  const shown = focused ? markers.filter((m) => m.id === focused) : markers;

  const review = useMutation({
    mutationFn: ({ id, next }: { id: string; next: Status }) => api.patch(`place-reports/${id}`, { status: next }),
    onSuccess: (_d, v) => {
      toast.success(v.next === "added" ? "Marked as added" : v.next === "dismissed" ? "Ignored" : "Reopened");
      qc.invalidateQueries({ queryKey: ["list", "place-reports"] });
    },
    onError: (e: Error) => toast.error("Couldn't update", { description: e.message }),
  });

  return (
    <>
      <PageHeader
        title={
          "Missing places"
        }
        description="Places riders searched for but couldn't find, so they dropped a pin instead. Add the place on Google Maps, then press “I added it”."
        actions={
          <Tabs
            value={status}
            onChange={setStatus}
            options={[
              { value: "open", label: "To do" },
              { value: "added", label: "Added" },
              { value: "dismissed", label: "Ignored" },
              { value: "all", label: "Everything" },
            ]}
          />
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="overflow-hidden">
          {list.error ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.isLoading ? (
            <LogoLoader label="Loading…" />
          ) : items.length === 0 ? (
            <EmptyState
              title={status === "open" ? "Nothing to do" : "Nothing here"}
              description={status === "open" ? "Riders haven't reported any missing places." : undefined}
              icon={<CheckCircle2 className="size-5 text-success" />}
            />
          ) : (
            <ul className="scroll-thin max-h-[calc(100vh-260px)] divide-y divide-border overflow-y-auto">
              {items.map((p) => {
                const id = place.id(p);
                const st = place.status(p);
                const busy = review.isPending && review.variables?.id === id;
                return (
                  <li
                    key={id}
                    onMouseEnter={() => setFocused(id)}
                    onMouseLeave={() => setFocused(null)}
                    id={id === placeId ? "opened-item" : undefined}
                    className={cx("p-4 transition-colors", id === placeId ? "bg-primary-soft" : focused === id && "bg-surface-2/60")}
                  >
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{place.name(p)}</p>
                          {status === "all" && <StatusBadge status={st} />}
                        </div>
                        {place.address(p) && <p className="mt-0.5 truncate text-sm text-muted">{place.address(p)}</p>}
                        {place.note(p) && <p className="mt-1 text-sm text-fg">“{place.note(p)}”</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                          <span title={dateTime(place.createdAt(p))}>{relativeTime(place.createdAt(p))}</span>
                          {place.lat(p) !== undefined && (
                            <a
                              href={`https://www.google.com/maps?q=${place.lat(p)},${place.lng(p)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:text-fg"
                            >
                              <MapPin className="size-3.5" /> See place in Google Maps
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {st === "open" ? (
                          <>
                            <Button size="sm" variant="primary" disabled={busy} onClick={() => review.mutate({ id, next: "added" })}>
                              <Check className="size-3.5" /> I added it
                            </Button>
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => review.mutate({ id, next: "dismissed" })}>
                              <X className="size-3.5" /> Ignore
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => review.mutate({ id, next: "open" })}>
                            Move back to To do
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={items.length} loading={list.isFetching} />
        </Card>

        <Card className="overflow-hidden">
          <MapView markers={shown} className="h-[calc(100vh-200px)] min-h-[420px] rounded-none" fitKey={`${status}-${focused ?? "all"}-${markers.length}`} />
        </Card>
      </div>
    </>
  );
}
