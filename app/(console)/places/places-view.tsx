"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, MapPin, MapPinPlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { useCursorList } from "@/lib/hooks";
import { dateTime, num, relativeTime, str } from "@/lib/format";
import { CursorPager } from "@/components/ui/data-table";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, cx, Skeleton, StatusBadge } from "@/components/ui/primitives";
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
  const [focused, setFocused] = useState<string | null>(null);
  const list = useCursorList<AnyRecord>("place-reports", { status: status === "all" ? "" : status }, { limit: 50 });
  const items = useMemo(() => list.data?.items ?? [], [list.data]);

  const markers: MapMarker[] = useMemo(
    () =>
      items
        .filter((p) => place.lat(p) !== undefined && place.lng(p) !== undefined)
        .map((p) => ({
          id: place.id(p),
          lat: place.lat(p)!,
          lng: place.lng(p)!,
          color: STATUS_COLOR[place.status(p)] ?? "#5b4bf5",
          popup: `<b>${escapeHtml(place.name(p))}</b>${place.address(p) ? `<br/>${escapeHtml(place.address(p))}` : ""}`,
        })),
    [items],
  );
  const shown = focused ? markers.filter((m) => m.id === focused) : markers;

  const review = useMutation({
    mutationFn: ({ id, next }: { id: string; next: Status }) => api.patch(`place-reports/${id}`, { status: next }),
    onSuccess: (_d, v) => {
      toast.success(v.next === "added" ? "Marked as added" : v.next === "dismissed" ? "Dismissed" : "Reopened");
      qc.invalidateQueries({ queryKey: ["list", "place-reports"] });
    },
    onError: (e: Error) => toast.error("Couldn't update", { description: e.message }),
  });

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-2.5">
            <MapPinPlus className="size-6 text-primary" /> Missing places
          </span>
        }
        description="Places riders couldn't find in search and pinned on the map. Add them to your maps data, then mark them as added."
        actions={
          <Tabs
            value={status}
            onChange={setStatus}
            options={[
              { value: "open", label: "Open" },
              { value: "added", label: "Added" },
              { value: "dismissed", label: "Dismissed" },
              { value: "all", label: "All" },
            ]}
          />
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="overflow-hidden">
          {list.error ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title={status === "open" ? "No open reports" : "Nothing here"}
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
                    className={cx("p-4 transition-colors", focused === id && "bg-surface-2/60")}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                        <MapPin className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{place.name(p)}</p>
                          <StatusBadge status={st} />
                        </div>
                        {place.address(p) && <p className="mt-0.5 truncate text-sm text-muted">{place.address(p)}</p>}
                        {place.note(p) && <p className="mt-1 text-sm text-fg">“{place.note(p)}”</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                          <span title={dateTime(place.createdAt(p))}>{relativeTime(place.createdAt(p))}</span>
                          {place.lat(p) !== undefined && (
                            <a
                              href={`https://www.google.com/maps?q=${place.lat(p)},${place.lng(p)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:text-fg"
                            >
                              <MapPin className="size-3" /> {place.lat(p)!.toFixed(5)}, {place.lng(p)!.toFixed(5)}
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {st === "open" ? (
                          <>
                            <Button size="sm" variant="primary" disabled={busy} onClick={() => review.mutate({ id, next: "added" })}>
                              <Check className="size-3.5" /> Added
                            </Button>
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => review.mutate({ id, next: "dismissed" })}>
                              <X className="size-3.5" /> Dismiss
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => review.mutate({ id, next: "open" })}>
                            Reopen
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
