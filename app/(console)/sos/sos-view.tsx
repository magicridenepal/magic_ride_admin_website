"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, MapPin, Phone, Siren } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { useCursorList } from "@/lib/hooks";
import { dateTime, relativeTime } from "@/lib/format";
import { sosMap } from "@/lib/mappers";
import { CursorPager } from "@/components/ui/data-table";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, cx, Field, StatusBadge, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Tabs } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { escapeHtml, MapView, type MapMarker } from "@/components/map-view";

export function SosView() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"open" | "resolved" | "all">("open");
  // A notification opens this page on one of them, whatever has been done about it since
  const alertId = useSearchParams().get("alert");
  const [opened, setOpened] = useState<string | null>(null);
  if (alertId !== opened) {
    setOpened(alertId);
    if (alertId) setStatus("all");
  }
  const list = useCursorList<AnyRecord>("sos", { status: status === "all" ? "" : status }, { limit: 50, refetchInterval: 15_000 });
  const [resolving, setResolving] = useState<AnyRecord | null>(null);
  const [notes, setNotes] = useState("");
  const [focused, setFocused] = useState<string | null>(null);

  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const openedIsShown = !!alertId && items.some((s) => sosMap.id(s) === alertId);
  useEffect(() => {
    if (openedIsShown) document.getElementById("opened-item")?.scrollIntoView({ block: "nearest" });
  }, [openedIsShown, alertId]);
  const markers: MapMarker[] = useMemo(
    () =>
      items
        .filter((s) => sosMap.lat(s) !== undefined && sosMap.lng(s) !== undefined)
        .map((s) => ({
          id: sosMap.id(s)!,
          lat: sosMap.lat(s)!,
          lng: sosMap.lng(s)!,
          color: /resolv/i.test(sosMap.status(s) ?? "") ? "#12805c" : "#e5394b",
          pulse: !/resolv/i.test(sosMap.status(s) ?? ""),
          popup: `<b>${escapeHtml(sosMap.reporterName(s) ?? "SOS")}</b><br/>${escapeHtml(sosMap.note(s) ?? "")}`,
        })),
    [items],
  );
  const focusedMarker = focused ? markers.filter((m) => m.id === focused) : markers;

  const resolve = useMutation({
    mutationFn: () => api.post(`sos/${sosMap.id(resolving!)}/resolve`, { notes: notes.trim() }),
    onSuccess: () => {
      toast.success("Marked as solved");
      qc.invalidateQueries({ queryKey: ["list", "sos"] });
      qc.invalidateQueries({ queryKey: ["sos-open-count"] });
      qc.invalidateQueries({ queryKey: ["dash-sos"] });
      setResolving(null);
      setNotes("");
    },
    onError: (e: Error) => toast.error("Couldn't mark as solved", { description: e.message }),
  });

  return (
    <>
      <PageHeader
        title={
          "SOS alerts"
        }
        description="When a rider or driver presses SOS in the app, it shows up here. Call them first, then write what you did. This page updates every 15 seconds."
        actions={
          <Tabs
            value={status}
            onChange={setStatus}
            options={[
              { value: "open", label: "Needs action" },
              { value: "resolved", label: "Solved" },
              { value: "all", label: "All" },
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
              title={status === "open" ? "No open alerts" : "No alerts"}
              description={status === "open" ? "Nobody is asking for help right now." : undefined}
              icon={<CheckCircle2 className="size-5 text-success" />}
            />
          ) : (
            <ul className="scroll-thin max-h-[calc(100vh-260px)] divide-y divide-border overflow-y-auto">
              {items.map((s) => {
                const open = !/resolv/i.test(sosMap.status(s) ?? "");
                const id = sosMap.id(s)!;
                return (
                  <li
                    key={id}
                    onMouseEnter={() => setFocused(id)}
                    onMouseLeave={() => setFocused(null)}
                    id={id === alertId ? "opened-item" : undefined}
                    className={cx("p-4 transition-colors", id === alertId ? "bg-primary-soft" : focused === id && "bg-surface-2/60")}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cx(
                          "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                          open ? "bg-danger-soft text-danger" : "bg-success-soft text-success",
                        )}
                      >
                        {open ? <Siren className="size-4" /> : <CheckCircle2 className="size-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{sosMap.reporterName(s) ?? "A rider or driver"}</p>
                          {sosMap.reporterRole(s) && (
                            <Badge>{sosMap.reporterRole(s) === "driver" ? "Driver" : "Rider"}</Badge>
                          )}
                          <StatusBadge status={sosMap.status(s)} />
                        </div>
                        {sosMap.reporterPhone(s) && (
                          <a
                            href={`tel:${sosMap.reporterPhone(s)}`}
                            className="tabular mt-1 inline-flex items-center gap-1.5 text-base font-medium text-primary hover:underline"
                          >
                            <Phone className="size-4" /> {sosMap.reporterPhone(s)}
                          </a>
                        )}
                        {sosMap.note(s) && <p className="mt-1 text-sm text-fg">{sosMap.note(s)}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                          <span title={dateTime(sosMap.createdAt(s))}>{relativeTime(sosMap.createdAt(s))}</span>
                          {sosMap.lat(s) !== undefined && (
                            <a
                              href={`https://www.google.com/maps?q=${sosMap.lat(s)},${sosMap.lng(s)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:text-fg"
                            >
                              <MapPin className="size-3.5" /> See place in Google Maps
                            </a>
                          )}
                          {sosMap.rideId(s) && (
                            <Link href={`/rides/${sosMap.rideId(s)}`} className="inline-flex items-center gap-1 hover:text-fg">
                              <ExternalLink className="size-3.5" /> {sosMap.reporterPhone(s) ? "Open the ride" : "Open the ride to see who it is"}
                            </Link>
                          )}
                        </div>
                        {!open && sosMap.resolutionNotes(s) && (
                          <p className="mt-2 rounded-md bg-surface-2 px-3 py-2 text-xs text-muted">
                            <span className="font-medium text-fg">What was done: </span>
                            {sosMap.resolutionNotes(s)}
                          </p>
                        )}
                      </div>
                      {open && (
                        <Button size="sm" variant="primary" onClick={() => setResolving(s)}>
                          Mark as solved
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={items.length} loading={list.isFetching} />
        </Card>

        <Card className="overflow-hidden">
          <MapView markers={focusedMarker} className="h-[calc(100vh-200px)] min-h-[420px] rounded-none" fitKey={`${status}-${focused ?? "all"}-${markers.length}`} />
        </Card>
      </div>

      <Modal
        open={Boolean(resolving)}
        onClose={() => { setResolving(null); setNotes(""); }}
        title="Mark SOS as solved"
        description="Write what happened and what you did. This is kept as a safety record."
        footer={
          <>
            <Button onClick={() => { setResolving(null); setNotes(""); }}>Cancel</Button>
            <Button variant="primary" disabled={notes.trim().length < 3} loading={resolve.isPending} onClick={() => resolve.mutate()}>
              Save and mark solved
            </Button>
          </>
        }
      >
        <Field label="What did you do?" hint="A short note is fine.">
          <Textarea
            rows={5}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="For example: Called the rider, they are safe. Warned the driver."
          />
        </Field>
      </Modal>
    </>
  );
}
