"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button, cx, Skeleton } from "./primitives";
import { EmptyState, ErrorState } from "./feedback";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
}

export function DataTable<T>({
  columns,
  rows,
  loading,
  error,
  onRetry,
  onRowClick,
  rowKey,
  empty,
  skeletonRows = 8,
}: {
  columns: Column<T>[];
  rows: T[] | undefined;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  rowKey: (row: T, index: number) => string;
  empty?: ReactNode;
  skeletonRows?: number;
}) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;

  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-2/60">
            {columns.map((c) => (
              <th
                key={c.key}
                className={cx(
                  "whitespace-nowrap px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-subtle",
                  c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left",
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && !rows
            ? Array.from({ length: skeletonRows }).map((_, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))
            : rows?.map((row, i) => (
                <tr
                  key={rowKey(row, i)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cx(
                    "border-b border-border transition-colors last:border-0",
                    onRowClick && "cursor-pointer hover:bg-surface-2/70",
                  )}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cx(
                        "px-4 py-3 align-middle",
                        c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left",
                        c.className,
                      )}
                    >
                      {c.cell(row, i)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows && rows.length === 0 && (empty ?? <EmptyState title="No results" description="Try adjusting your filters." />)}
    </div>
  );
}

/** Cursor pagination: keeps a stack of previous cursors so admins can go back. */
export function CursorPager({
  page,
  hasNext,
  onPrev,
  onNext,
  count,
  loading,
}: {
  page: number;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  count?: number;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted">
      <span>
        Page <span className="font-medium text-fg">{page}</span>
        {count !== undefined && <> · {count} shown</>}
      </span>
      <div className="flex gap-2">
        <Button size="sm" onClick={onPrev} disabled={page <= 1 || loading} icon={<ChevronLeft className="size-3.5" />}>
          Previous
        </Button>
        <Button size="sm" onClick={onNext} disabled={!hasNext || loading}>
          Next <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
