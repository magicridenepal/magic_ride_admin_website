"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import { api, type AnyRecord } from "@/lib/api";
import { useCursorList } from "@/lib/hooks";
import { dateTime, humanize, pick, relativeTime, str } from "@/lib/format";
import { findRows } from "@/lib/reports";
import { CursorPager } from "@/components/ui/data-table";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Button, Card, cx, Select } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";

/** `entity` values the server writes (it matches them exactly), in plain words. */
const ENTITIES: Record<string, string> = {
  rides: "Rides",
  drivers: "Drivers",
  users: "User accounts",
  sos_events: "SOS alerts",
  place_reports: "Missing places",
  pricing_rules: "Prices",
  service_zones: "Areas",
  app_settings: "App settings",
  admin_users: "Staff accounts",
  media_assets: "Documents",
};

const ACTIONS: Record<string, string> = {
  "admin.login": "Signed in",
  "admin.totp_enabled": "Turned on 2-step sign-in",
  "driver.kyc_approve": "Approved a driver",
  "vehicle.comfort": "Changed who gets Comfort rides",
  "driver.kyc_reject": "Rejected a driver's documents",
  "media.view": "Looked at a document",
  "place_report.status": "Updated a missing place",
  "pricing.update": "Changed prices",
  "ride.adjust_fare": "Changed a ride price",
  "settings.update": "Changed app settings",
  "sos.resolve": "Solved an SOS alert",
  "staff.create": "Added a staff member",
  "user.block": "Blocked an account",
  "user.unblock": "Unblocked an account",
  "zone.create": "Added an area",
  "zone.delete": "Deleted an area",
  "parcel_office.create": "Added a parcel office",
  "parcel_office.update": "Changed a parcel office",
  "parcel.receive": "Received a parcel at the office",
  "parcel.send": "Sent a parcel from the office",
};

const actionWords = (a: string | undefined) => (a ? ACTIONS[a] ?? humanize(a.replace(/\./g, " ")) : "—");

/** Detail page of the changed item, for the kinds that have one. */
function itemHref(entity: string | undefined, id: string | undefined) {
  if (!id) return undefined;
  if (entity === "rides") return `/rides/${id}`;
  if (entity === "drivers") return `/drivers/${id}`;
  return undefined;
}

function plain(v: unknown): string {
  if (v === undefined || v === null || v === "") return "Empty";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

const actionIsSerious = (a: string | undefined) => /reject|\.block/.test(a ?? "");

function Diff({ before, after }: { before: unknown; after: unknown }) {
  const b = (before && typeof before === "object" ? before : {}) as AnyRecord;
  const a = (after && typeof after === "object" ? after : {}) as AnyRecord;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]),
  );
  if (!keys.length) return <p className="text-[13px] text-muted">Nothing was changed, this was only looked at or opened.</p>;
  return (
    <table className="w-full max-w-2xl text-[13px]">
      <thead>
        <tr className="text-left text-xs font-medium text-muted">
          <th className="py-1.5 pr-4">What changed</th>
          <th className="py-1.5 pr-4">Old value</th>
          <th className="py-1.5">New value</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((k) => (
          <tr key={k} className="border-t border-border">
            <td className="py-1.5 pr-4 text-muted">{humanize(k)}</td>
            <td className="break-all py-1.5 pr-4 text-muted">{plain(b[k])}</td>
            <td className="break-all py-1.5 font-medium">{plain(a[k])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AuditView() {
  const [entity, setEntity] = useState("");
  const [actorId, setActorId] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const list = useCursorList<AnyRecord>("audit-logs", { entity, actorId }, { limit: 50 });
  // Names for the "Done by" column and the staff filter; the log itself may only carry staff IDs.
  const staff = useQuery({ queryKey: ["staff"], queryFn: async () => findRows((await api.get("staff")).data) });
  const nameOf = (id: string | undefined) => str(staff.data?.find((s) => str(s, "id") === id), "fullName", "email");
  const items = list.data?.items ?? [];

  return (
    <>
      <PageHeader title="Activity log" description="Every change made by staff in this panel, newest first. It can't be edited or deleted. Click a row to see exactly what changed." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="w-48" aria-label="What was changed">
            <option value="">All changes</option>
            {Object.entries(ENTITIES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Select value={actorId} onChange={(e) => setActorId(e.target.value)} className="w-52" aria-label="Staff member">
            <option value="">All staff</option>
            {staff.data?.map((s) => (
              <option key={str(s, "id")} value={str(s, "id")}>{str(s, "fullName", "email")}</option>
            ))}
          </Select>
          {(entity || actorId) && (
            <Button variant="ghost" size="sm" icon={<X className="size-3.5" />} onClick={() => { setEntity(""); setActorId(""); }}>
              Clear
            </Button>
          )}
        </div>

        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <LogoLoader label="Loading…" />
        ) : items.length === 0 ? (
          <EmptyState title="No activity found" />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/60 text-left text-[13px] font-medium text-muted">
                  <th className="w-8" />
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">Done by</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Where</th>
                </tr>
              </thead>
              <tbody>
                {items.map((log, i) => {
                  const id = str(log, "id") ?? String(i);
                  const isOpen = open === id;
                  const action = str(log, "action", "event", "type");
                  const entity = str(log, "entity");
                  const href = itemHref(entity, str(log, "entityId"));
                  const before = pick(log, "before", "old", "previous", "changes.before");
                  const after = pick(log, "after", "new", "next", "changes.after");
                  return (
                    <Fragment key={id}>
                      <tr
                        onClick={() => setOpen(isOpen ? null : id)}
                        className={cx("cursor-pointer border-b border-border hover:bg-surface-2/60", isOpen && "bg-surface-2/60")}
                      >
                        <td className="pl-3">
                          <ChevronRight className={cx("size-4 text-subtle transition-transform", isOpen && "rotate-90")} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-[13px] text-muted" title={dateTime(str(log, "createdAt", "at", "timestamp"))}>
                          {relativeTime(str(log, "createdAt", "at", "timestamp"))}
                        </td>
                        <td className="px-3 py-3">
                          {str(log, "actorName") ?? nameOf(str(log, "actorId")) ?? (str(log, "actorType") === "admin" ? "Staff member" : "System")}
                        </td>
                        <td className="px-3 py-3">
                          <span className={cx("font-medium", actionIsSerious(action) && "text-danger")}>{actionWords(action)}</span>
                        </td>
                        <td className="px-3 py-3">
                          {href ? (
                            <Link href={href} onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">
                              {entity === "rides" ? "Open the ride" : "Open the driver"}
                            </Link>
                          ) : (
                            <span className="text-muted">{entity ? ENTITIES[entity] ?? humanize(entity) : "—"}</span>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-border bg-surface-2/40">
                          <td />
                          <td colSpan={4} className="space-y-3 px-3 py-4">
                            <Diff before={before} after={after} />
                            <p className="text-xs text-muted">
                              {dateTime(str(log, "createdAt", "at", "timestamp"))}
                              {str(log, "ip", "ipAddress") && `, from internet address ${str(log, "ip", "ipAddress")}`}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={items.length} loading={list.isFetching} />
      </Card>
    </>
  );
}
