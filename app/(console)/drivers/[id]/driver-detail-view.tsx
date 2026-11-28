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
import { dateOnly, dateTime, humanize, str } from "@/lib/format";
import { docMap, driverMap } from "@/lib/mappers";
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
} from "@/components/ui/primitives";
import { AutoFields, IdChip, KeyValue, RawJson } from "@/components/ui/details";
import { Modal } from "@/components/ui/modal";
import { VehicleTag } from "@/components/entities";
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
    <div className={cx("overflow-hidden rounded-xl border bg-surface", selected ? "border-danger" : "border-border")}>
      <button
        type="button"
        onClick={() => url && setPreview(true)}
        className="relative flex aspect-[4/3] w-full items-center justify-center bg-surface-2"
      >
        {media.isLoading ? (
          <LogoSpinner size={40} className="text-primary" label="Loading document" />
        ) : url && !isPdf ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={docMap.type(doc) ?? "document"} className="h-full w-full object-cover" />
        ) : url ? (
          <FileText className="size-10 text-subtle" />
        ) : (
          <div className="text-center text-xs text-subtle">
            <FileImage className="mx-auto mb-1 size-6" />
            {media.error ? "Preview unavailable" : "No file"}
          </div>
        )}
      </button>
      <div className="space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium">{humanize(docMap.type(doc) ?? "Document")}</p>
          <StatusBadge status={docMap.status(doc)} />
        </div>
        {docMap.expiresOn(doc) && <p className="text-xs text-muted">Expires {dateOnly(docMap.expiresOn(doc))}</p>}
        {docMap.reason(doc) && <p className="text-xs text-danger">{docMap.reason(doc)}</p>}
        <div className="flex items-center justify-between gap-2">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Open original <ExternalLink className="size-3" />
            </a>
          ) : (
            <span />
          )}
          {rejectMode && docMap.id(doc) && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-danger">
              <input type="checkbox" checked={selected} onChange={onToggleReject} className="accent-[var(--danger)]" />
              Flag
            </label>
          )}
        </div>
        {rejectMode && selected && (
          <Input
            placeholder="What's wrong with this document?"
            value={rejectReason}
            maxLength={300}
            onChange={(e) => onReasonChange(e.target.value)}
            className="h-8 text-xs"
          />
        )}
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title={humanize(docMap.type(doc) ?? "Document")} size="lg">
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
    onError: (e: Error) => toast.error("Approval failed", { description: e.message }),
  });

  const allReasons = [...reasons, ...(customReason.trim() ? [customReason.trim()] : [])];
  const flaggedDocs = Object.entries(docReasons).map(([docId, reason]) => ({ id: docId, reason: reason.trim() }));
  const rejectValid = allReasons.length >= 1 && allReasons.length <= 10 && flaggedDocs.every((d) => d.reason.length > 0);

  const reject = useMutation({
    mutationFn: () => api.post(`drivers/${id}/kyc/reject`, { reasons: allReasons, documents: flaggedDocs, suspend }),
    onSuccess: () => {
      toast.success(suspend ? "KYC rejected and driver suspended" : "KYC rejected", {
        description: "The driver will be notified to resubmit.",
      });
      setRejectOpen(false);
      setRejectMode(false);
      setReasons([]);
      setCustomReason("");
      setDocReasons({});
      setSuspend(false);
      refresh();
    },
    onError: (e: Error) => toast.error("Rejection failed", { description: e.message }),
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
  const prevReasons = driverMap.rejectionReasons(d);
  // Vehicles/documents added after approval stay pending until approved again.
  const pendingItems = [...docs, ...vehicles].filter((x) => String(x.status ?? "").toLowerCase() === "pending").length;
  const approvedWithPending = kyc === "approved" && pendingItems > 0;

  return (
    <>
      <Link href="/drivers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Back to drivers
      </Link>

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={driverMap.name(d)} src={driverMap.avatar(d)} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{driverMap.name(d) ?? "Unnamed driver"}</h1>
              <StatusBadge status={kyc} />
              {driverMap.online(d) && <Badge tone="success" dot>Online</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {driverMap.phone(d) && <span>{driverMap.phone(d)}</span>}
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
                  Continue rejection{flaggedDocs.length ? ` (${flaggedDocs.length})` : ""}
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" icon={<XCircle className="size-4 text-danger" />} onClick={() => setRejectMode(true)}>
                  Reject KYC
                </Button>
                <Button
                  variant="success"
                  icon={<CheckCircle2 className="size-4" />}
                  onClick={() => setApproveOpen(true)}
                  disabled={kyc === "approved" && !approvedWithPending}
                >
                  {approvedWithPending
                    ? `Approve ${pendingItems} pending item${pendingItems > 1 ? "s" : ""}`
                    : kyc === "approved" ? "Approved" : "Approve KYC"}
                </Button>
              </>
            )}
          </div>
        </div>
        {rejectMode && (
          <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
            Flag specific documents below to tell the driver exactly what to re-upload, then continue.
          </p>
        )}
        {prevReasons && prevReasons.length > 0 && !rejectMode && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-medium text-danger">
              <ShieldX className="size-4" /> Previous rejection reasons
            </p>
            <ul className="list-disc pl-5 text-danger/90">
              {prevReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="KYC documents" description={`${docs.length} uploaded`} />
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
                <EmptyState title="No documents uploaded" icon={<FileImage className="size-5" />} />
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
                      <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2">
                        <VehicleTag type={String(v.vehicleType ?? "")} />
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
                    <StatusBadge status={str(v, "status")} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No vehicles registered" />
            )}
          </Card>
          <RawJson data={d} />
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Profile" />
            <div className="p-5">
              <KeyValue
                columns={1}
                items={[
                  ["License number", <span key="l" className="font-mono">{driverMap.license(d) ?? "—"}</span>],
                  ["License expiry", dateOnly(driverMap.licenseExpiry(d))],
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
                  ["Total trips", driverMap.trips(d)?.toLocaleString() ?? "—"],
                  ["Joined", dateTime(driverMap.createdAt(d))],
                  ["KYC submitted", dateTime(driverMap.submittedAt(d))],
                ]}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Other fields" />
            <div className="p-5">
              <AutoFields
                data={d}
                columns={1}
                exclude={["id", "fullName", "phone", "email", "city", "licenseNumber", "licenseExpiry", "kycStatus", "createdAt", "rating"]}
              />
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve this driver?"
        description="All documents will be marked verified and the driver can start accepting rides immediately."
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
            <p className="text-sm text-muted">{docs.length} documents · {vehicles.length} vehicle(s)</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject KYC"
        description="The driver sees these reasons in the app and can resubmit."
        footer={
          <>
            <Button onClick={() => setRejectOpen(false)}>Back</Button>
            <Button variant="danger" disabled={!rejectValid} loading={reject.isPending} onClick={() => reject.mutate()}>
              {suspend ? "Reject & suspend" : "Reject KYC"}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Reasons (1–10)</p>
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
          <Field label="Other reason">
            <Input value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Optional custom reason" />
          </Field>
          {flaggedDocs.length > 0 && (
            <div className="rounded-lg bg-surface-2 p-3 text-xs">
              <p className="mb-1 font-medium">{flaggedDocs.length} document(s) flagged</p>
              {flaggedDocs.some((x) => !x.reason) && (
                <p className="text-danger">Add a reason to every flagged document before rejecting.</p>
              )}
            </div>
          )}
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Suspend driver</p>
              <p className="text-xs text-muted">Use for fraud or serious violations. Blocks resubmission.</p>
            </div>
            <Switch checked={suspend} onChange={setSuspend} label="Suspend driver" />
          </div>
        </div>
      </Modal>
    </>
  );
}
