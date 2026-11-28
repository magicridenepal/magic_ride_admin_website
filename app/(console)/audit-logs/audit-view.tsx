"use client";

import { ChevronRight, X } from "lucide-react";
import { Fragment, useState } from "react";
import type { AnyRecord } from "@/lib/api";
import { useCursorList, useDebounced } from "@/lib/hooks";
import { dateTime, pick, relativeTime, str } from "@/lib/format";
import { CursorPager } from "@/components/ui/data-table";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, cx, Input, Select, Skeleton, type Tone } from "@/components/ui/primitives";
import { IdChip } from "@/components/ui/details";
import { PersonCell } from "@/components/entities";

const ENTITIES = ["user", "driver", "ride", "pricing", "settings", "zone", "sos", "staff", "admin"];

function actionTone(action: string | undefined): Tone {
  if (!action) return "neutral";
  if (/delete|block|reject|suspend|revoke/i.test(action)) return "danger";
  if (/create|approve|unblock|enable/i.test(action)) return "success";
  if (/update|adjust|put|patch|resolve/i.test(action)) return "info";
  if (/login|auth/i.test(action)) return "primary";
  return "neutral";
}

function Diff({ before, after }: { before: unknown; after: unknown }) {
  const b = (before && typeof before === "object" ? before : {}) as AnyRecord;
  const a = (after && typeof after === "object" ? after : {}) as AnyRecord;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]),
  );
  if (!keys.length) return null;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-wide text-subtle">
          <th className="py-1.5 pr-4">Field</th>
          <th className="py-1.5 pr-4">Before</th>
          <th className="py-1.5">After</th>
        </tr>
      </thead>
      <tbody className="font-mono">
        {keys.map((k) => (
          <tr key={k} className="border-t border-border">
            <td className="py-1.5 pr-4 text-muted">{k}</td>
            <td className="py-1.5 pr-4 text-danger line-through decoration-danger/40">{JSON.stringify(b[k]) ?? "—"}</td>
            <td className="py-1.5 text-success">{JSON.stringify(a[k]) ?? "—"}</td>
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
  const debouncedActor = useDebounced(actorId.trim());
  const list = useCursorList<AnyRecord>("audit-logs", { entity, actorId: debouncedActor }, { limit: 50 });
  const items = list.data?.items ?? [];

  return (
    <>
      <PageHeader title="Audit logs" description="Immutable record of every administrative action. Click an entry to inspect the change." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="w-44">
            <option value="">All entities</option>
            {ENTITIES.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </Select>
          <Input placeholder="Filter by actor ID" value={actorId} onChange={(e) => setActorId(e.target.value)} className="w-72 font-mono text-xs" />
          {(entity || actorId) && (
            <Button variant="ghost" size="sm" icon={<X className="size-3.5" />} onClick={() => { setEntity(""); setActorId(""); }}>
              Clear
            </Button>
          )}
        </div>

        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="No audit entries" />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/60 text-left text-[11px] uppercase tracking-wide text-subtle">
                  <th className="w-8" />
                  <th className="px-3 py-2.5 font-semibold">When</th>
                  <th className="px-3 py-2.5 font-semibold">Actor</th>
                  <th className="px-3 py-2.5 font-semibold">Action</th>
                  <th className="px-3 py-2.5 font-semibold">Entity</th>
                  <th className="px-3 py-2.5 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {items.map((log, i) => {
                  const id = str(log, "id") ?? String(i);
                  const isOpen = open === id;
                  const action = str(log, "action", "event", "type");
                  const before = pick(log, "before", "old", "previous", "changes.before");
                  const after = pick(log, "after", "new", "next", "changes.after");
                  const meta = pick(log, "metadata", "meta", "details", "payload", "data");
                  return (
                    <Fragment key={id}>
                      <tr
                        onClick={() => setOpen(isOpen ? null : id)}
                        className={cx("cursor-pointer border-b border-border hover:bg-surface-2/60", isOpen && "bg-surface-2/60")}
                      >
                        <td className="pl-3">
                          <ChevronRight className={cx("size-4 text-subtle transition-transform", isOpen && "rotate-90")} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted" title={dateTime(str(log, "createdAt", "at", "timestamp"))}>
                          {relativeTime(str(log, "createdAt", "at", "timestamp"))}
                        </td>
                        <td className="px-3 py-3">
                          <PersonCell
                            name={str(log, "actor.fullName", "actor.name", "actorName", "actor.email")}
                            sub={str(log, "actor.email", "actorEmail", "actorRole", "actor.role")}
                            size={26}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={actionTone(action)}>{action ?? "—"}</Badge>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-xs font-medium capitalize">{str(log, "entity", "entityType", "resource") ?? "—"}</p>
                          <IdChip id={str(log, "entityId", "resourceId", "targetId")} />
                        </td>
                        <td className="max-w-xs truncate px-3 py-3 text-xs text-muted">
                          {str(log, "reason", "message", "summary", "metadata.reason") ?? ""}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-border bg-surface-2/40">
                          <td />
                          <td colSpan={5} className="space-y-3 px-3 py-4">
                            <Diff before={before} after={after} />
                            <pre className="scroll-thin max-h-72 overflow-auto rounded-lg border border-border bg-surface p-3 font-mono text-[11px] text-muted">
                              {JSON.stringify(meta ?? log, null, 2)}
                            </pre>
                            <p className="text-[11px] text-subtle">
                              {dateTime(str(log, "createdAt", "at", "timestamp"))}
                              {str(log, "ip", "ipAddress") && ` · IP ${str(log, "ip", "ipAddress")}`}
                              {str(log, "requestId") && ` · Request ${str(log, "requestId")}`}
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
