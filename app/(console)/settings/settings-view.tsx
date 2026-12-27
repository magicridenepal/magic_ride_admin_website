"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Braces, RotateCcw, Save, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api, type AnyRecord } from "@/lib/api";
import { humanize } from "@/lib/format";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { Badge, Button, Card, CardHeader, Input, Select, Switch, Textarea } from "@/components/ui/primitives";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { NumberInput } from "@/components/ui/number-input";
import { Tabs } from "@/components/ui/details";
import { partLabel, settingInfo, toServerNames, type SettingInfo } from "@/lib/setting-labels";

type Values = Record<string, unknown>;

function valueType(v: unknown): "boolean" | "number" | "string" | "json" {
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "number") return "number";
  if (typeof v === "string") return "string";
  return "json";
}

function JsonField({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Textarea
        rows={Math.min(10, Math.max(3, text.split("\n").length))}
        className="font-mono text-xs"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(JSON.parse(e.target.value));
            setError(null);
          } catch {
            setError("Invalid JSON – value not updated");
          }
        }}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Grouped setting whose values are all numbers / on-off / empty: one simple field per part instead of JSON. */
function isSimpleGroup(v: unknown): v is Record<string, number | boolean | null> {
  return (
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).length > 0 &&
    Object.values(v as AnyRecord).every((x) => x === null || typeof x === "number" || typeof x === "boolean")
  );
}

function GroupField({
  info,
  value,
  onChange,
}: {
  info: SettingInfo | undefined;
  value: Record<string, number | boolean | null>;
  onChange: (v: unknown) => void;
}) {
  const setPart = (key: string, v: number | boolean | null) => onChange({ ...value, [key]: v });
  return (
    <div className="space-y-2">
      {Object.entries(value).map(([key, v]) => (
        <div key={key} className="flex items-center justify-between gap-3">
          <span className="text-sm">{partLabel(info, key)}</span>
          {typeof v === "boolean" ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">{v ? "On" : "Off"}</span>
              <Switch checked={v} onChange={(on) => setPart(key, on)} label={partLabel(info, key)} />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <NumberInput
                className="tabular w-28"
                min={0}
                step={info?.rupees ? "0.01" : "any"}
                // Empty = no limit (null); rupee settings are stored in paisa
                value={v === null ? null : info?.rupees ? v / 100 : v}
                emptyValue={-1}
                onValueChange={(n) =>
                  setPart(key, n < 0 ? null : info?.rupees ? Math.round(n * 100) : n)
                }
                placeholder="No limit"
              />
              {info?.partUnit && <span className="w-20 text-xs text-muted">{info.partUnit}</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface Bargaining {
  mode: "off" | "increase" | "decrease" | "both";
  max_increase_percent: number;
  max_decrease_percent: number;
}

const isBargaining = (k: string, v: unknown): v is Bargaining =>
  k === "bargaining" && !!v && typeof v === "object" && "mode" in v;

/** The server refuses anything outside these limits. */
const clampPercent = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n)));

function BargainingField({ value, onChange }: { value: Bargaining; onChange: (v: unknown) => void }) {
  const { mode, max_increase_percent: up, max_decrease_percent: down } = value;
  const canRaise = mode === "increase" || mode === "both";
  const canLower = mode === "decrease" || mode === "both";
  const rupees = [canLower && 200 - (200 * down) / 100, canRaise && 200 + (200 * up) / 100].filter(
    (n): n is number => typeof n === "number",
  );
  return (
    <div className="space-y-3">
      <Select
        value={mode}
        onChange={(e) => onChange({ ...value, mode: e.target.value })}
        aria-label="What riders may do with the price"
      >
        <option value="off">Off: riders can&apos;t change the price</option>
        <option value="increase">Riders can only raise the price</option>
        <option value="decrease">Riders can only lower the price</option>
        <option value="both">Riders can raise or lower the price</option>
      </Select>
      {canRaise && (
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm">Most they can add</span>
          <span className="flex items-center gap-2">
            <NumberInput
              className="tabular w-28"
              min={0}
              max={200}
              value={up}
              onValueChange={(n) => onChange({ ...value, max_increase_percent: clampPercent(n, 200) })}
            />
            <span className="w-20 text-xs text-muted">% of the price</span>
          </span>
        </label>
      )}
      {canLower && (
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm">Most they can take off</span>
          <span className="flex items-center gap-2">
            <NumberInput
              className="tabular w-28"
              min={0}
              max={90}
              value={down}
              onValueChange={(n) => onChange({ ...value, max_decrease_percent: clampPercent(n, 90) })}
            />
            <span className="w-20 text-xs text-muted">% of the price</span>
          </span>
        </label>
      )}
      {mode !== "off" && (
        <p className="text-xs text-muted">
          Example: on a Rs 200 ride they can choose{" "}
          {mode === "both"
            ? `from Rs ${Math.ceil(rupees[0])} to Rs ${Math.floor(rupees[1])}`
            : mode === "increase"
              ? `up to Rs ${Math.floor(rupees[0])}`
              : `down to Rs ${Math.ceil(rupees[0])}`}
          .{canLower && " The price never goes below the vehicle's lowest price."}
        </p>
      )}
    </div>
  );
}

function SettingRow({
  k,
  value,
  dirty,
  onChange,
}: {
  k: string;
  value: unknown;
  dirty: boolean;
  onChange: (v: unknown) => void;
}) {
  const t = valueType(value);
  const info = settingInfo(k);
  return (
    <div className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-start">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium">
          {info?.label ?? humanize(k)}
          {dirty && <Badge tone="warning">Changed</Badge>}
        </p>
        {info?.help && <p className="mt-0.5 text-xs text-muted">{info.help}</p>}
      </div>
      <div>
        {t === "boolean" ? (
          <div className="flex h-9 items-center gap-3">
            <Switch checked={value as boolean} onChange={onChange} label={info?.label ?? k} />
            <span className="text-sm text-muted">{value ? "On" : "Off"}</span>
          </div>
        ) : t === "number" ? (
          <div className="flex items-center gap-2">
            <NumberInput value={value as number} onValueChange={onChange} className="tabular w-32" />
            {info?.unit && <span className="shrink-0 text-xs text-muted">{info.unit}</span>}
          </div>
        ) : t === "string" ? (
          <Input value={value as string} onChange={(e) => onChange(e.target.value)} className="w-32" />
        ) : isBargaining(k, value) ? (
          <BargainingField value={value} onChange={onChange} />
        ) : isSimpleGroup(value) ? (
          <GroupField info={info} value={value} onChange={onChange} />
        ) : (
          <JsonField value={value} onChange={onChange} />
        )}
      </div>
    </div>
  );
}

export function SettingsView() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["settings", "server-names"],
    queryFn: async () => {
      const { data } = await api.get<AnyRecord>("settings");
      return toServerNames(data?.values ?? data ?? {}) as Values;
    },
  });

  const [draft, setDraft] = useState<Values | null>(null);
  const [mode, setMode] = useState<"form" | "json">("form");
  const [rawText, setRawText] = useState("");
  const [rawError, setRawError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const values = useMemo(() => draft ?? q.data ?? {}, [draft, q.data]);
  const original = useMemo(() => q.data ?? {}, [q.data]);
  const dirtyKeys = useMemo(() => {
    const keys = new Set([...Object.keys(values), ...Object.keys(original)]);
    return [...keys].filter((k) => JSON.stringify(values[k]) !== JSON.stringify(original[k]));
  }, [values, original]);

  const save = useMutation({
    // Only what changed, so two people editing different settings don't undo each other
    mutationFn: () => api.put("settings", { values: Object.fromEntries(dirtyKeys.map((k) => [k, values[k]])) }),
    onSuccess: () => {
      toast.success("Saved", { description: `${dirtyKeys.length} change(s) applied` });
      setDraft(null);
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e: Error) => toast.error("Couldn't save settings", { description: e.message }),
  });

  const update = (k: string, v: unknown) => setDraft({ ...values, [k]: v });

  const keys = Object.keys(values)
    .filter((k) => `${k} ${settingInfo(k)?.label ?? ""}`.toLowerCase().includes(filter.toLowerCase()))
    .sort();

  return (
    <>
      <PageHeader
        title="App settings"
        description="How the rider and driver apps behave: how far to look for drivers, time limits and features. Changes reach the apps as soon as you save."
        actions={
          <>
            {dirtyKeys.length > 0 && (
              <Button icon={<RotateCcw className="size-4" />} onClick={() => setDraft(null)}>
                Undo my changes
              </Button>
            )}
            <Button
              variant="primary"
              icon={<Save className="size-4" />}
              disabled={!dirtyKeys.length || (mode === "json" && Boolean(rawError))}
              loading={save.isPending}
              onClick={() => save.mutate()}
            >
              Save{dirtyKeys.length ? ` (${dirtyKeys.length})` : ""}
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader
          title={
            <Tabs
              value={mode}
              onChange={(m) => {
                if (m === "json") {
                  setRawText(JSON.stringify(values, null, 2));
                  setRawError(null);
                }
                setMode(m);
              }}
              options={[
                { value: "form", label: "Simple view" },
                { value: "json", label: <span className="flex items-center gap-1"><Braces className="size-3.5" /> Code view (advanced)</span> },
              ]}
            />
          }
          actions={
            mode === "form" && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                <Input placeholder="Find a setting" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 w-48 pl-8 text-xs" />
              </div>
            )
          }
        />
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.isLoading ? (
          <LogoLoader label="Loading…" />
        ) : mode === "json" ? (
          <div className="p-5">
            <Textarea
              rows={22}
              className="font-mono text-xs"
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                try {
                  const parsed = JSON.parse(e.target.value);
                  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
                  // The server only knows a fixed list of settings
                  const wrong =
                    Object.keys(original).find((k) => !(k in parsed)) ?? Object.keys(parsed).find((k) => !(k in original));
                  if (wrong) {
                    setRawError(`Settings can't be added, renamed or removed here, only changed. Check "${wrong}".`);
                    return;
                  }
                  setDraft(parsed);
                  setRawError(null);
                } catch {
                  setRawError("Must be a valid JSON object.");
                }
              }}
            />
            {rawError && <p className="mt-2 text-xs text-danger">{rawError}</p>}
          </div>
        ) : keys.length === 0 ? (
          <EmptyState title={filter ? "No matching settings" : "No settings defined"} />
        ) : (
          <div className="divide-y divide-border">
            {keys.map((k) => (
              <SettingRow
                key={k}
                k={k}
                value={values[k]}
                dirty={dirtyKeys.includes(k)}
                onChange={(v) => update(k, v)}
              />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
