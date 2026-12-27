"use client";

import { AlertCircle, Eye, EyeOff } from "lucide-react";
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
  const notice = expired ? "You were signed out because you were away for a while. Please sign in again." : null;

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
        const message: string = detailText || payload?.error?.message || "We couldn't sign you in. Check your email and password.";
        if (/TOTP|MFA|2FA|OTP_REQUIRED|CODE_REQUIRED/i.test(code)) setShowTotp(true);
        setError(res.status === 429 ? "Too many tries. Please wait one minute, then try again." : message);
        return;
      }
      window.location.href = safeNext(new URLSearchParams(window.location.search).get("next"));
    } catch {
      setError("We couldn't reach the server. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 sm:p-8">
      <div className="mb-6">
        <div className="mb-5 flex items-center gap-2.5">
          <BrandLogo size={32} />
          <span className="font-semibold">Magic Ride</span>
        </div>
        <h1 className="text-xl font-semibold">Sign in to the staff panel</h1>
        <p className="mt-1 text-sm text-muted">Use the email and password your manager gave you.</p>
      </div>

      {notice && !error && (
        <div className="mb-4 rounded-md border border-border bg-info-soft px-3.5 py-2.5 text-sm text-info">{notice}</div>
      )}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-md bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email">
          <div>
            <Input
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@magicride.com"
              className="h-10"
            />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              required
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 pr-10"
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
          <Field label="6-digit code" hint="Open your code app (for example Google Authenticator) and type the code shown for Magic Ride.">
            <div>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={totp}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="h-10 font-mono tracking-[0.3em]"
              />
            </div>
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => setShowTotp(true)}
            className="text-[13px] font-medium text-primary hover:underline"
          >
            I use a 6-digit code to sign in
          </button>
        )}

        <Button type="submit" variant="primary" loading={loading} className="h-10 w-full justify-center">
          Sign in
        </Button>
      </form>

      <p className="mt-6 border-t border-border pt-4 text-[13px] text-muted">
        No account, or forgot your password? Ask your manager. Only the main admin can add or reset staff accounts.
      </p>
    </div>
  );
}
