"use client";

import { AlertTriangle, Inbox, RefreshCw, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { Button, Card, cx } from "./primitives";
import { LogoSpinner } from "./logo-spinner";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-[13px] text-muted">{eyebrow}</div>}
        <h1 className="text-[22px] font-semibold leading-tight text-fg">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title = "Nothing here yet",
  description,
  icon,
  action,
}: {
  title?: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-2.5 text-subtle">{icon ?? <Inbox className="size-6" strokeWidth={1.5} />}</div>
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const apiErr = error instanceof ApiError ? error : null;
  const forbidden = apiErr?.status === 403;
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className={cx("mb-2.5", forbidden ? "text-warning" : "text-danger")}>
        {forbidden ? <ShieldAlert className="size-6" strokeWidth={1.5} /> : <AlertTriangle className="size-6" strokeWidth={1.5} />}
      </div>
      <p className="text-sm font-medium text-fg">
        {forbidden ? "You can't open this" : "This couldn't be loaded"}
      </p>
      <p className="mt-1 max-w-md text-sm text-muted">
        {forbidden
          ? "Your staff role doesn't include this. Ask a super admin if you need it."
          : (error as Error)?.message ?? "Please try again in a moment."}
      </p>
      {apiErr?.requestId && (
        <p className="mt-2 text-xs text-subtle">
          If it keeps happening, send this code to the tech team: <span className="font-mono">{apiErr.requestId}</span>
        </p>
      )}
      {onRetry && !forbidden && (
        <Button className="mt-4" size="sm" onClick={onRetry} icon={<RefreshCw className="size-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "primary",
  loading,
  alert,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  tone?: "primary" | "success" | "warning" | "danger" | "info";
  loading?: boolean;
  /** Show the number in red (something needs attention). */
  alert?: boolean;
}) {
  const toneText = {
    primary: "text-subtle",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
    info: "text-info",
  }[tone];
  return (
    <Card className="px-4 py-3.5">
      <p className="flex items-center gap-1.5 text-[13px] text-muted">
        {icon && <span className={cx("shrink-0", toneText)}>{icon}</span>}
        {label}
      </p>
      {loading ? (
        <div className="mt-1.5 flex h-8 items-center text-primary">
          <LogoSpinner size={24} />
        </div>
      ) : (
        <p className={cx("tabular mt-1 text-[26px] font-semibold leading-8", alert ? "text-danger" : "text-fg")}>{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}
