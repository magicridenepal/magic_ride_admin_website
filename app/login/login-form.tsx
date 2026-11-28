"use client";

import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useClientValue } from "@/lib/hooks";
import { BrandLogo } from "@/components/brand-logo";
import { Button, Field, Input } from "@/components/ui/primitives";

function safeNext(raw: string | null): string {
  // Only allow same-site relative paths to prevent open redirects.
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) return "/";
  return raw;
}

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [showTotp, setShowTotp] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = useClientValue(() => new URLSearchParams(window.location.search).has("expired"), false);
  const notice = expired ? "Your session expired. Please sign in again." : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, totpCode: totp.trim() || null }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const code: string = payload?.error?.code ?? "";
        const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
        const detailText = details
          .map((d: { field?: string; issue?: string }) => (d?.issue ? `${d.field ? `${d.field}: ` : ""}${d.issue}` : ""))
          .filter(Boolean)
          .join("; ");
        const message: string = detailText || payload?.error?.message || "Sign in failed.";
        if (/TOTP|MFA|2FA|OTP_REQUIRED|CODE_REQUIRED/i.test(code)) setShowTotp(true);
        setError(res.status === 429 ? "Too many attempts. Please wait a minute and try again." : message);
        return;
      }
      window.location.href = safeNext(new URLSearchParams(window.location.search).get("next"));
    } catch {
      setError("Network error. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8">
        <BrandLogo size={44} className="mb-6 lg:hidden" />
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1.5 text-sm text-muted">Use your Magic Ride staff account.</p>
      </div>

      {notice && !error && (
        <div className="mb-4 rounded-lg border border-border bg-info-soft px-3.5 py-2.5 text-sm text-info">{notice}</div>
      )}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Work email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@magicride.com"
              className="h-10 pl-9"
            />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              required
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="h-10 px-9"
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-subtle hover:text-fg"
              aria-label={showPw ? "Hide password" : "Show password"}
            >
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>

        {showTotp ? (
          <Field label="Authenticator code" hint="6-digit code from your authenticator app">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={totp}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="h-10 pl-9 font-mono tracking-[0.3em]"
              />
            </div>
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => setShowTotp(true)}
            className="text-xs font-medium text-primary hover:underline"
          >
            I have two-factor authentication enabled
          </button>
        )}

        <Button type="submit" variant="primary" loading={loading} className="h-10 w-full justify-center">
          Sign in {!loading && <ArrowRight className="size-4" />}
        </Button>
      </form>

      <p className="mt-8 text-center text-xs text-subtle">
        Accounts are created by a super admin. Contact your administrator for access.
      </p>
    </div>
  );
}
