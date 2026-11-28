"use client";

import { useState } from "react";
import { cx } from "./primitives";

export interface ChartPoint {
  label: string;
  value: number;
  secondary?: number;
}

/**
 * Minimal, dependency-free bar chart with hover tooltip.
 * `secondary` renders as an inner darker bar (e.g. commission within gross revenue).
 */
export function BarChart({
  data,
  format = (v) => v.toLocaleString("en-IN"),
  height = 220,
  primaryLabel = "Value",
  secondaryLabel,
}: {
  data: ChartPoint[];
  format?: (v: number) => string;
  height?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.secondary ?? 0)));
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <div className="flex gap-3" style={{ height }}>
        <div className="tabular flex flex-col justify-between pb-6 text-right text-[10px] text-subtle">
          {ticks.map((t) => (
            <span key={t}>{format(Math.round(max * t))}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-0 bottom-6 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-border" />
            ))}
          </div>
          <div className="absolute inset-0 bottom-6 flex items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => (
              <div
                key={`${d.label}-${i}`}
                className="group relative flex h-full flex-1 items-end"
                onMouseEnter={() => setHover(i)}
              >
                <div
                  className={cx(
                    "relative w-full rounded-t-[3px] bg-primary/70 transition-colors",
                    hover === i ? "bg-primary" : "",
                  )}
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
                >
                  {d.secondary !== undefined && d.value > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 rounded-t-[2px] bg-[#2b1fb0]/80 dark:bg-[#c6c0ff]/70"
                      style={{ height: `${Math.min(100, (d.secondary / d.value) * 100)}%` }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex h-5 gap-[3px]">
            {data.map((d, i) => (
              <div key={i} className="flex-1 truncate text-center text-[10px] text-subtle">
                {i % labelEvery === 0 ? d.label : ""}
              </div>
            ))}
          </div>
        </div>
      </div>
      {hovered && (
        <div className="pointer-events-none absolute right-0 top-0 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-pop">
          <p className="mb-1 font-medium text-fg">{hovered.label}</p>
          <p className="tabular text-muted">
            <span className="mr-1.5 inline-block size-2 rounded-sm bg-primary/70" />
            {primaryLabel}: <span className="font-medium text-fg">{format(hovered.value)}</span>
          </p>
          {hovered.secondary !== undefined && (
            <p className="tabular text-muted">
              <span className="mr-1.5 inline-block size-2 rounded-sm bg-[#2b1fb0]/80 dark:bg-[#c6c0ff]/70" />
              {secondaryLabel}: <span className="font-medium text-fg">{format(hovered.secondary)}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
