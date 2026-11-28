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
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-xs font-medium text-muted">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h1>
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
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-surface-2 text-subtle">
        {icon ?? <Inbox className="size-5" />}
      </div>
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
      <div
        className={cx(
          "mb-3 flex size-11 items-center justify-center rounded-full",
          forbidden ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger",
        )}
      >
        {forbidden ? <ShieldAlert className="size-5" /> : <AlertTriangle className="size-5" />}
      </div>
      <p className="text-sm font-medium text-fg">
        {forbidden ? "You don't have access to this" : "Something went wrong"}
      </p>
      <p className="mt-1 max-w-md text-sm text-muted">
        {forbidden
          ? "Your staff role doesn't include this permission. Ask a super admin if you need it."
          : (error as Error)?.message ?? "Unexpected error"}
      </p>
      {apiErr?.requestId && (
        <p className="mt-2 font-mono text-[11px] text-subtle">Request ID: {apiErr.requestId}</p>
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
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  tone?: "primary" | "success" | "warning" | "danger" | "info";
  loading?: boolean;
}) {
  const toneBg = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
    info: "bg-info-soft text-info",
  }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        {icon && (
          <span className={cx("flex size-8 items-center justify-center rounded-lg", toneBg)}>{icon}</span>
        )}
      </div>
      {loading ? (
        <div className="mt-2 flex h-7 items-center text-primary">
          <LogoSpinner size={26} />
        </div>
      ) : (
        <p className="tabular mt-1 text-2xl font-semibold tracking-tight text-fg">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-subtle">{hint}</p>}
    </Card>
  );
}
