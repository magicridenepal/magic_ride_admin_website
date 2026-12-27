"use client";

import { Check, ChevronDown, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { dateTime, humanize, isMoneyKey, money } from "@/lib/format";
import { cx } from "./primitives";

export function KeyValue({ items, columns = 2 }: { items: [string, ReactNode][]; columns?: 1 | 2 | 3 }) {
  return (
    <dl
      className={cx(
        "grid gap-x-6 gap-y-4",
        columns === 1 && "grid-cols-1",
        columns === 2 && "grid-cols-1 sm:grid-cols-2",
        columns === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
      )}
    >
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] text-muted">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-fg">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className={cx("inline-flex text-subtle hover:text-fg", className)}
      aria-label="Copy"
      title="Copy to clipboard"
    >
      {done ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
    </button>
  );
}

export function IdChip({ id }: { id: unknown }) {
  const s = String(id ?? "");
  if (!s) return <span className="text-subtle">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
      {s.length > 12 ? `${s.slice(0, 8)}…${s.slice(-4)}` : s}
      <CopyButton value={s} />
    </span>
  );
}

/** Formats an arbitrary value for display, using the key name as a hint. */
export function formatValue(key: string, v: unknown): ReactNode {
  if (v === null || v === undefined || v === "") return <span className="text-subtle">—</span>;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return isMoneyKey(key) ? money(v) : v.toLocaleString("en-IN");
  if (typeof v === "string") {
    if (/(At|_at|date|Date|On|_on)$/.test(key) && !Number.isNaN(Date.parse(v))) return dateTime(v);
    return v;
  }
  return <code className="font-mono text-xs text-muted">{JSON.stringify(v)}</code>;
}

/** Renders the scalar fields of an unknown object as a key/value grid. */
export function AutoFields({
  data,
  exclude = [],
  columns = 3,
}: {
  data: unknown;
  exclude?: string[];
  columns?: 1 | 2 | 3;
}) {
  if (!data || typeof data !== "object") return null;
  const items = Object.entries(data as Record<string, unknown>)
    .filter(([k, v]) => !exclude.includes(k) && (v === null || typeof v !== "object"))
    .map(([k, v]) => [humanize(k), formatValue(k, v)] as [string, ReactNode]);
  if (!items.length) return null;
  return <KeyValue items={items} columns={columns} />;
}

/** All data the server sent, collapsed. Only useful for the tech team when something looks wrong. */
export function RawJson({ data, title = "Technical details (for the tech team)" }: { data: unknown; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-dashed border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-muted hover:text-fg"
      >
        {title}
        <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <pre className="scroll-thin max-h-96 overflow-auto border-t border-dashed border-border bg-surface-2/50 p-4 font-mono text-[11px] leading-relaxed text-muted">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
}) {
  return (
    <div className="scroll-thin flex gap-0.5 overflow-x-auto rounded-md border border-border bg-surface-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1 text-[13px] font-medium transition",
            value === o.value ? "bg-surface text-fg ring-1 ring-border" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className="rounded-full bg-surface-2 px-1.5 text-[10px] text-muted">{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
