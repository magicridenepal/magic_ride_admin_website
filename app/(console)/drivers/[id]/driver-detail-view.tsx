"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileImage,
  FileText,
  ShieldX,
  Star,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { dateOnly, integer, num, pick, relativeTime, str } from "@/lib/format";
import { docLabel, docMap, driverMap, KYC_LABELS, rideMap } from "@/lib/mappers";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  cx,
  Field,
  Input,
  StatusBadge,
  Switch,
  toneFor,
} from "@/components/ui/primitives";
import { IdChip, KeyValue, RawJson } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { RidePrice, RouteCell, VehicleIcon } from "@/components/entities";
import { DetailSkeleton } from "@/components/ui/page-skeleton";
import { LogoSpinner } from "@/components/ui/logo-spinner";

const COMMON_REASONS = [
  "Document image is blurry or unreadable",
  "Document has expired",
  "Name does not match across documents",
  "License category does not cover vehicle type",
  "Vehicle registration (bluebook) missing or invalid",
  "Profile photo does not show a clear face",
];

/** Fetches a short-lived signed URL for a private KYC document. */
function useMediaUrl(mediaId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["media-url", mediaId],
    enabled: Boolean(mediaId) && enabled,
    staleTime: 4 * 60_000,
    queryFn: async () => {
      const { data } = await api.get<AnyRecord | string>(`media/${mediaId}/url`);
      return typeof data === "string" ? data : str(data, "url", "signedUrl", "secureUrl");
    },
  });
}

function DocumentCard({
  doc,
  selected,
  onToggleReject,
  rejectReason,
  onReasonChange,
  rejectMode,
}: {
  doc: AnyRecord;
  selected: boolean;
  onToggleReject: () => void;
  rejectReason: string;
  onReasonChange: (s: string) => void;
  rejectMode: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const mediaId = docMap.mediaId(doc);
  const media = useMediaUrl(mediaId, true);
  const url = media.data ?? docMap.url(doc);
  const isPdf = url?.toLowerCase().includes(".pdf");

  return (
    <div className={cx("overflow-hidden rounded-lg border bg-surface", selected ? "border-danger" : "border-border")}>
      <button
        type="button"
        onClick={() => url && setPreview(true)}
        className="relative flex aspect-[4/3] w-full items-center justify-center bg-surface-2"
      >
        {media.isLoading ? (
          <LogoSpinner size={40} className="text-primary" label="Loading document" />
        ) : url && !isPdf ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={docLabel(docMap.type(doc))} className="h-full w-full object-cover" />
        ) : url ? (
          <FileText className="size-10 text-subtle" />
        ) : (
          <div className="text-center text-xs text-subtle">
            <FileImage className="mx-auto mb-1 size-6" />
            {media.error ? "The picture could not be loaded" : "No file"}
          </div>
        )}
      </button>
      <div className="space-y-2 p-3">
        <p className="text-sm font-medium leading-snug">{docLabel(docMap.type(doc))}</p>
        <StatusBadge status={docMap.status(doc)} />
        {docMap.expiresOn(doc) && <p className="text-xs text-muted">Expires {dateOnly(docMap.expiresOn(doc))}</p>}
        {docMap.reason(doc) && <p className="text-xs text-danger">{docMap.reason(doc)}</p>}
        <div className="flex items-center justify-between gap-2">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Open full size <ExternalLink className="size-3" />
            </a>
          ) : (
            <span />
          )}
          {rejectMode && docMap.id(doc) && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-danger">
              <input type="checkbox" checked={selected} onChange={onToggleReject} className="accent-[var(--danger)]" />
              Has a problem
            </label>
          )}
        </div>
        {rejectMode && selected && (
          <Input
            placeholder="What is wrong? For example: photo is blurry"
            value={rejectReason}
            maxLength={300}
            onChange={(e) => onReasonChange(e.target.value)}
            className="h-8 text-xs"
          />
        )}
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title={docLabel(docMap.type(doc))} size="lg">
        {url &&
          (isPdf ? (
            <iframe src={url} className="h-[70vh] w-full rounded-lg" title="Document" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="mx-auto max-h-[70vh] rounded-lg" />
          ))}
      </Modal>
    </div>
  );
}

export function DriverDetailView() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [customReason, setCustomReason] = useState("");
  const [docReasons, setDocReasons] = useState<Record<string, string>>({});
  const [suspend, setSuspend] = useState(false);

  const q = useQuery({
    queryKey: ["driver", id],
    queryFn: async () => {
      const { data } = await api.get<AnyRecord>(`drivers/${id}`);
      return ((data as AnyRecord)?.driver as AnyRecord) ? { ...(data as AnyRecord), ...((data as AnyRecord).driver as AnyRecord) } : data;
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["driver", id] });
    qc.invalidateQueries({ queryKey: ["list", "drivers"] });
    qc.invalidateQueries({ queryKey: ["dash-kyc"] });
  };

  const approve = useMutation({
    mutationFn: () => api.post(`drivers/${id}/kyc/approve`),
    onSuccess: () => {
      toast.success("Driver approved", { description: "They can now go online and accept rides." });
      setApproveOpen(false);
      refresh();
    },
    onError: (e: Error) => toast.error("Couldn't approve the driver", { description: e.message }),
  });

  const comfort = useMutation({
    mutationFn: ({ vehicleId, on }: { vehicleId: string; on: boolean }) =>
      api.put(`vehicles/${vehicleId}/comfort`, { comfort: on }),
    onSuccess: (_, { on }) => {
      toast.success(on ? "This car now gets Comfort rides" : "This car no longer gets Comfort rides", {
        description: on ? "It still gets Economy rides too." : "It still gets Economy rides.",
      });
      refresh();
    },
    onError: (e: Error) => toast.error("Couldn't change this car", { description: e.message }),
  });

  const allReasons = [...reasons, ...(customReason.trim() ? [customReason.trim()] : [])];
  const flaggedDocs = Object.entries(docReasons).map(([docId, reason]) => ({ id: docId, reason: reason.trim() }));
  const rejectValid = allReasons.length >= 1 && allReasons.length <= 10 && flaggedDocs.every((d) => d.reason.length > 0);

  const reject = useMutation({
    mutationFn: () => api.post(`drivers/${id}/kyc/reject`, { reasons: allReasons, documents: flaggedDocs, suspend }),
    onSuccess: () => {
      toast.success(suspend ? "Driver rejected and banned" : "Documents rejected", {
        description: suspend
          ? "The driver can no longer use the driver app."
          : "The driver sees your reasons in the app and can send new documents.",
      });
      setRejectOpen(false);
      setRejectMode(false);
      setReasons([]);
      setCustomReason("");
      setDocReasons({});
      setSuspend(false);
      refresh();
    },
    onError: (e: Error) => toast.error("Couldn't reject the driver", { description: e.message }),
  });

  if (q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );
  if (!q.data) return <DetailSkeleton label="Loading driver…" />;

  const d = q.data as AnyRecord;
  const docs = driverMap.documents(d);
  const vehicles = driverMap.vehicles(d);
  const kyc = driverMap.kycStatus(d);
  const lastReason = str(d, "kycRejectReason");
  const prevReasons = driverMap.rejectionReasons(d) ?? (lastReason && kyc !== "approved" ? [lastReason] : undefined);
  const recentRides = pick<AnyRecord[]>(d, "recentRides") ?? [];
  const acceptance = num(d, "acceptanceRate");
  // Vehicles/documents added after approval stay pending until approved again.
  const pendingItems = [...docs, ...vehicles].filter((x) => String(x.status ?? "").toLowerCase() === "pending").length;
  const approvedWithPending = kyc === "approved" && pendingItems > 0;

  return (
    <>
      <Link href="/drivers" className="mb-3 inline-flex md:hidden items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> All drivers
      </Link>

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={driverMap.name(d)} src={driverMap.avatar(d)} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{driverMap.name(d) ?? "Unnamed driver"}</h1>
              <Badge tone={toneFor(kyc)} dot>{kyc ? KYC_LABELS[kyc] ?? kyc : "Not sent yet"}</Badge>
              {driverMap.online(d) && <Badge tone="success" dot>Online</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {driverMap.phone(d) && (
                <a href={`tel:${driverMap.phone(d)}`} className="tabular text-primary hover:underline">{driverMap.phone(d)}</a>
              )}
              {driverMap.email(d) && <span>{driverMap.email(d)}</span>}
              {driverMap.city(d) && <span>{driverMap.city(d)}</span>}
              <IdChip id={driverMap.id(d)} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {rejectMode ? (
              <>
                <Button onClick={() => { setRejectMode(false); setDocReasons({}); }}>Cancel</Button>
                <Button variant="danger" icon={<XCircle className="size-4" />} onClick={() => setRejectOpen(true)}>
                  Next: write reasons{flaggedDocs.length ? ` (${flaggedDocs.length})` : ""}
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" icon={<XCircle className="size-4 text-danger" />} onClick={() => setRejectMode(true)}>
                  Reject documents
                </Button>
                <Button
                  variant="success"
                  icon={<CheckCircle2 className="size-4" />}
                  onClick={() => setApproveOpen(true)}
                  disabled={kyc === "approved" && !approvedWithPending}
                >
                  {approvedWithPending
                    ? `Approve ${pendingItems} new document${pendingItems > 1 ? "s" : ""}`
                    : kyc === "approved" ? "Already approved" : "Approve driver"}
                </Button>
              </>
            )}
          </div>
        </div>
        {rejectMode && (
          <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
            Tick “Has a problem” on each bad document below, so the driver knows what to send again. Then press Next.
          </p>
        )}
        {prevReasons && prevReasons.length > 0 && !rejectMode && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-medium text-danger">
              <ShieldX className="size-4" /> Reasons given last time
            </p>
            <ul className="list-disc pl-5 text-danger/90">
              {prevReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Documents" description={`${docs.length} uploaded`} />
            <div className="p-5">
              {docs.length ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {docs.map((doc, i) => {
                    const docId = docMap.id(doc) ?? String(i);
                    return (
                      <DocumentCard
                        key={docId}
                        doc={doc}
                        rejectMode={rejectMode}
                        selected={docId in docReasons}
                        rejectReason={docReasons[docId] ?? ""}
                        onToggleReject={() =>
                          setDocReasons((prev) => {
                            const next = { ...prev };
                            if (docId in next) delete next[docId];
                            else next[docId] = "";
                            return next;
                          })
                        }
                        onReasonChange={(s) => setDocReasons((prev) => ({ ...prev, [docId]: s }))}
                      />
                    );
                  })}
                </div>
              ) : (
                <EmptyState title="No documents sent yet" icon={<FileImage className="size-5" />} />
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Vehicles" />
            {vehicles.length ? (
              <ul className="divide-y divide-border">
                {vehicles.map((v, i) => (
                  <li key={String(v.id ?? i)} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2 text-muted">
                        <VehicleIcon type={String(v.vehicleType ?? "")} className="size-5" />
                      </span>
                      <div>
                        <p className="text-sm font-medium">
                          {[v.make, v.model, v.year].filter(Boolean).join(" ") || "Vehicle"}
                        </p>
                        <p className="text-xs text-muted">
                          <span className="font-mono">{String(v.plateNumber ?? "—")}</span>
                          {v.color ? ` · ${String(v.color)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {v.vehicleType === "car" && typeof v.isComfort === "boolean" && (
                        <label className="flex items-center gap-2 text-[13px]" title="Comfort cars also keep getting Economy rides">
                          Gets Comfort rides
                          <Switch
                            checked={v.isComfort}
                            disabled={comfort.isPending}
                            onChange={(on) => comfort.mutate({ vehicleId: String(v.id), on })}
                            label="Gets Comfort rides"
                          />
                        </label>
                      )}
                      <StatusBadge status={str(v, "status")} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No vehicle added yet" />
            )}
          </Card>
          {recentRides.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader title="Latest rides" />
              <ul className="divide-y divide-border">
                {recentRides.map((r) => (
                  <li key={rideMap.id(r)}>
                    <Link
                      href={`/rides/${rideMap.id(r)}`}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3 hover:bg-surface-2/60 sm:grid-cols-[6rem_minmax(0,1fr)_10rem]"
                    >
                      <span className="hidden text-[13px] text-muted sm:block">{relativeTime(rideMap.createdAt(r))}</span>
                      <RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact />
                      <span className="flex flex-col items-end gap-1 text-sm">
                        <RidePrice ride={r} />
                        <StatusBadge status={rideMap.status(r)} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <RawJson data={d} />
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="About this driver" />
            <div className="p-5">
              <KeyValue
                columns={1}
                items={[
                  ["Licence number", <span key="l" className="font-mono">{driverMap.license(d) ?? "—"}</span>],
                  ["Licence valid until", dateOnly(driverMap.licenseExpiry(d))],
                  [
                    "Rating",
                    driverMap.rating(d) !== undefined ? (
                      <span key="r" className="inline-flex items-center gap-1">
                        <Star className="size-3.5 fill-warning text-warning" /> {driverMap.rating(d)!.toFixed(2)}
                      </span>
                    ) : (
                      "—"
                    ),
                  ],
                  ["Completed trips", integer(driverMap.trips(d))],
                  ["Ride requests accepted", acceptance === undefined ? "—" : `${Math.round(acceptance * 100)}%`],
                  ["Signed up", dateOnly(driverMap.createdAt(d))],
                  ["Documents checked", str(d, "kycReviewedAt") ? dateOnly(str(d, "kycReviewedAt")) : "Not yet"],
                ]}
              />
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve this driver?"
        description="All their documents will be marked as checked. The driver can go online and take rides straight away."
        size="sm"
        footer={
          <>
            <Button onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button variant="success" loading={approve.isPending} onClick={() => approve.mutate()}>
              Approve driver
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-3">
          <Avatar name={driverMap.name(d)} size={40} />
          <div>
            <p className="font-medium">{driverMap.name(d)}</p>
            <p className="text-sm text-muted">{docs.length} {docs.length === 1 ? "document" : "documents"}, {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject documents"
        description="The driver sees these reasons in the app, fixes the problem and sends the documents again."
        footer={
          <>
            <Button onClick={() => setRejectOpen(false)}>Back</Button>
            <Button variant="danger" disabled={!rejectValid} loading={reject.isPending} onClick={() => reject.mutate()}>
              {suspend ? "Reject and ban" : "Reject documents"}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Reasons (choose at least one)</p>
            <div className="space-y-2">
              {COMMON_REASONS.map((r) => (
                <label key={r} className="flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[var(--danger)]"
                    checked={reasons.includes(r)}
                    onChange={() => setReasons((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))}
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>
          <Field label="Another reason">
            <Input value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Optional. Write it in your own words" />
          </Field>
          {flaggedDocs.length > 0 && (
            <div className="rounded-lg bg-surface-2 p-3 text-xs">
              <p className="mb-1 font-medium">{flaggedDocs.length} {flaggedDocs.length === 1 ? "document has" : "documents have"} a problem</p>
              {flaggedDocs.some((x) => !x.reason) && (
                <p className="text-danger">Write a reason for every document you marked as having a problem.</p>
              )}
            </div>
          )}
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Ban this driver</p>
              <p className="text-xs text-muted">Only for fraud or serious rule-breaking. The driver can&apos;t send documents again.</p>
            </div>
            <Switch checked={suspend} onChange={setSuspend} label="Ban this driver" />
          </div>
        </div>
      </Modal>
    </>
  );
}
