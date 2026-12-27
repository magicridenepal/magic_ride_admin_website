"use client";

import clsx from "clsx";
import { User } from "lucide-react";
import { LogoSpinner } from "./logo-spinner";
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

export { clsx as cx };

/* ------------------------------- Button ------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
type ButtonSize = "sm" | "md" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  secondary: "bg-surface text-fg border border-border-strong/70 hover:bg-surface-2",
  ghost: "text-muted hover:text-fg hover:bg-surface-2",
  danger: "bg-danger text-white hover:brightness-95",
  success: "bg-success text-white hover:brightness-95",
};
const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-[13px] gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
  icon: "h-8 w-8 justify-center",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex shrink-0 items-center rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <LogoSpinner size={size === "sm" ? 18 : 20} label="Working" /> : icon}
      {children}
    </button>
  );
});

/* ----------------------------- Form fields ---------------------------- */

const fieldBase =
  "rounded-md border border-border-strong/70 bg-surface px-3 text-sm text-fg placeholder:text-subtle transition focus:border-primary focus:outline-none focus:ring-3 focus:ring-[var(--ring)] disabled:opacity-60";

/** Fields fill their container unless the caller sets a width or height. */
function fieldSize(className: string | undefined, height?: string) {
  const own = ` ${className ?? ""}`;
  return clsx(!/\sw-/.test(own) && "w-full", height && !/\sh-/.test(own) && height);
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={clsx(fieldBase, fieldSize(className, "h-9"), className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={clsx(fieldBase, fieldSize(className), "min-h-24 py-2", className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={clsx(fieldBase, fieldSize(className, "h-9"), "cursor-pointer", className)} {...rest}>
        {children}
      </select>
    );
  },
);

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-[13px] font-medium text-fg">{label}</span>
      {children}
      {error ? (
        <span className="text-xs text-danger">{error}</span>
      ) : hint ? (
        <span className="text-xs text-subtle">{hint}</span>
      ) : null}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-primary" : "bg-border-strong",
      )}
    >
      <span
        className={clsx(
          "inline-block size-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-4.5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/* -------------------------------- Card -------------------------------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={clsx("rounded-lg border border-border bg-surface", className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5",
        className,
      )}
    >
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-fg">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/* -------------------------------- Badge ------------------------------- */

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  primary: "bg-primary-soft text-primary border-transparent",
  success: "bg-success-soft text-success border-transparent",
  warning: "bg-warning-soft text-warning border-transparent",
  danger: "bg-danger-soft text-danger border-transparent",
  info: "bg-info-soft text-info border-transparent",
};

export function Badge({
  tone = "neutral",
  children,
  dot,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-1.5 py-px text-xs font-medium",
        toneClasses[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/**
 * Plain words for status codes from the API, so staff never see codes like NO_DRIVER_FOUND.
 * Matched case-insensitively; anything not listed is shown with underscores turned into spaces.
 */
export const STATUS_LABELS: Record<string, string> = {
  requested: "Ride requested",
  searching: "Looking for driver",
  accepted: "Driver accepted",
  driver_arriving: "Driver on the way",
  arrived: "Driver at pickup",
  in_progress: "On trip",
  started: "On trip",
  on_trip: "On trip",
  completed: "Completed",
  cancelled: "Cancelled",
  cancelled_by_passenger: "Cancelled by rider",
  cancelled_by_driver: "Cancelled by driver",
  no_driver_found: "No driver found",
  no_driver: "No driver found",
  expired: "Expired",
  pending: "Waiting for check",
  draft: "Not sent yet",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Banned",
  active: "Active",
  blocked: "Blocked",
  deleted: "Deleted",
  disabled: "Turned off",
  open: "Needs action",
  in_review: "Being checked",
  resolved: "Solved",
  added: "Added",
  dismissed: "Ignored",
  online: "Online",
  offline: "Offline",
  paid: "Paid",
  unpaid: "Not paid",
  acknowledged: "Being handled",
  collected: "Paid",
  failed: "Failed",
};

export function statusLabel(status: string | undefined | null): string {
  if (!status) return "";
  const key = String(status).trim().toLowerCase();
  const label = STATUS_LABELS[key] ?? key.replace(/[_-]+/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const STATUS_TONES: [RegExp, Tone][] = [
  [/unpaid/i, "warning"],
  [/(no_driver|offline|inactive)/i, "neutral"],
  [/(complete|approved|active|verified|resolved|online|paid|collected|success|enabled|added)/i, "success"],
  [/(pending|submitted|review|requested|searching|matching|waiting|draft|processing)/i, "warning"],
  [/(cancel|reject|block|suspend|fail|declin|expired|banned|open|sos|disabled)/i, "danger"],
  [/(progress|ongoing|started|arriv|accepted|assigned|enroute|en_route|on_trip|busy)/i, "info"],
];

export function toneFor(status: string | undefined): Tone {
  if (!status) return "neutral";
  for (const [re, tone] of STATUS_TONES) if (re.test(status)) return tone;
  return "neutral";
}

export function StatusBadge({ status }: { status: string | undefined | null }) {
  if (!status) return <span className="text-subtle">—</span>;
  return (
    <Badge tone={toneFor(String(status))} dot>
      {statusLabel(status)}
    </Badge>
  );
}

/* ------------------------------ Skeleton ------------------------------ */

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-md bg-surface-2", className)} />;
}

/* ------------------------------- Avatar ------------------------------- */

export function Avatar({ name, src, size = 32 }: { name?: string; src?: string; size?: number }) {
  // Only real letters: a phone number in place of a name shows the person icon instead of "+".
  const letters = (name ?? "")
    .trim()
    .split(/\s+/)
    .map((p) => [...p][0])
    .filter((c) => c && /\p{L}/u.test(c))
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name ?? ""}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-surface-2 font-semibold text-muted ring-1 ring-border"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {letters || <User style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} aria-hidden />}
    </span>
  );
}
