"use client";

import { useState } from "react";
import { cx } from "./primitives";

export interface ChartPoint {
  label: string;
  value: number;
  secondary?: number;
}

/** Rounds the top of the scale up to an easy number (1, 2, 2.5 or 5 times a power of ten). */
function niceMax(max: number, unit: number): number {
  const v = Math.max(max / unit, 4);
  const step = v / 4;
  const pow = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 5, 10].find((n) => n * pow >= step)! * pow;
  return nice * 4 * unit;
}

/**
 * Small bar chart. `secondary` is a part of `value` (our share of the fare) and is drawn as the
 * darker bottom of the same bar. `unit` is the size of 1 on the scale (100 for paisa).
 */
export function BarChart({
  data,
  format = (v) => v.toLocaleString("en-IN"),
  height = 220,
  unit = 1,
  primaryLabel = "Value",
  secondaryLabel,
}: {
  data: ChartPoint[];
  format?: (v: number) => string;
  height?: number;
  unit?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)), unit);
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const labelEvery = Math.max(1, Math.ceil(data.length / (data.length > 7 ? 6 : 7)));
  const hovered = hover !== null ? data[hover] : undefined;
  const gap = data.length > 45 ? "gap-px" : "gap-[3px]";

  return (
    <div>
      <div className="mb-4 flex min-h-5 flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-chart" />
          {primaryLabel}
          {hovered && <span className="tabular font-semibold text-fg">{format(hovered.value)}</span>}
        </span>
        {secondaryLabel && (
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-chart-part" />
            {secondaryLabel}
            {hovered && <span className="tabular font-semibold text-fg">{format(hovered.secondary ?? 0)}</span>}
          </span>
        )}
        <span className="ml-auto">{hovered ? <span className="font-medium text-fg">{hovered.label}</span> : null}</span>
      </div>
      <div className="flex gap-3" style={{ height }}>
        <div className="tabular flex flex-col justify-between pb-6 text-right text-xs leading-none text-subtle">
          {ticks.map((t) => (
            <span key={t}>{format(max * t)}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-0 bottom-6 flex flex-col justify-between py-[5px]">
            {ticks.map((t) => (
              <div key={t} className={cx("border-t", t === 0 ? "border-border-strong" : "border-border")} />
            ))}
          </div>
          <div className={cx("absolute inset-x-0 bottom-[29px] top-[5px] flex items-end", gap)} onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => (
              <div
                key={`${d.label}-${i}`}
                className="flex h-full min-w-0 flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)}
                title={`${d.label}: ${format(d.value)}`}
              >
                <div
                  className={cx(
                    "relative w-full max-w-9 overflow-hidden rounded-t-[2px] bg-chart transition-opacity",
                    hover !== null && hover !== i && "opacity-50",
                  )}
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
                >
                  {!!d.secondary && d.value > 0 && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-chart-part"
                      style={{ height: `${Math.min(100, (d.secondary / d.value) * 100)}%` }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className={cx("absolute inset-x-0 bottom-0 flex h-4", gap)}>
            {data.map((d, i) => (
              <div key={i} className="relative min-w-0 flex-1">
                {i % labelEvery === 0 && (
                  <span
                    className={cx(
                      "absolute whitespace-nowrap text-xs leading-4 text-subtle",
                      // Phones only have room for every second date
                      data.length > 7 && (i / labelEvery) % 2 === 1 && "max-sm:hidden",
                      i === 0 && data.length > 7 ? "left-0" : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    {d.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
