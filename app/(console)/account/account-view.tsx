"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, logout, type AnyRecord } from "@/lib/api";
import { dateTime, str } from "@/lib/format";
import { ROLE_LABELS, useAdminMe } from "@/lib/hooks";
import { CopyButton, KeyValue } from "@/components/ui/details";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Avatar, Badge, Button, Card, CardHeader, Field, Input } from "@/components/ui/primitives";
import { LogoLoader, LogoSpinner } from "@/components/ui/logo-spinner";

function TotpSetup({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [secret, setSecret] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");

  const setup = useMutation({
    mutationFn: async () => (await api.post<AnyRecord>("auth/totp/setup")).data,
    onSuccess: (data) => {
      setSecret(str(data, "secret", "base32", "totpSecret") ?? null);
      setUri(str(data, "otpauthUrl", "otpauthUri", "otpauth_url", "provisioningUri", "uri", "url") ?? null);
    },
    onError: (e: Error) => toast.error("Couldn't start 2FA setup", { description: e.message }),
  });

  const enable = useMutation({
    mutationFn: () => api.post("auth/totp/enable", { code }),
    onSuccess: () => {
      toast.success("Two-factor authentication enabled", { description: "You'll need a code from your app at every sign-in." });
      qc.invalidateQueries({ queryKey: ["admin-me"] });
      onDone();
    },
    onError: (e: Error) => toast.error("Code not accepted", { description: e.message }),
  });

  useEffect(() => {
    const value = uri ?? (secret ? `otpauth://totp/MagicRide%20Admin?secret=${secret}&issuer=MagicRide` : null);
    if (!value) return;
    QRCode.toDataURL(value, { margin: 1, width: 220 }).then(setQr).catch(() => setQr(null));
  }, [uri, secret]);

  if (!secret && !uri) {
    return (
      <Button variant="primary" icon={<Smartphone className="size-4" />} loading={setup.isPending} onClick={() => setup.mutate()}>
        Set up authenticator app
      </Button>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="2FA QR code" width={180} height={180} className="rounded-lg border border-border bg-white p-2" />
        ) : (
          <div className="flex size-[180px] items-center justify-center rounded-lg border border-border text-primary">
            <LogoSpinner size={44} label="Loading QR code" />
          </div>
        )}
      </div>
      <div className="space-y-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Open Google Authenticator, 1Password, Authy or similar.</li>
          <li>Scan the QR code, or enter the secret key manually.</li>
          <li>Enter the 6-digit code shown in the app to confirm.</li>
        </ol>
        {secret && (
          <div className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm">
            <span className="break-all">{secret}</span>
            <CopyButton value={secret} />
          </div>
        )}
        <div className="flex items-end gap-2">
          <Field label="Verification code" className="w-44">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="font-mono tracking-[0.3em]"
              placeholder="123456"
            />
          </Field>
          <Button variant="primary" disabled={code.length < 6} loading={enable.isPending} onClick={() => enable.mutate()}>
            Verify & enable
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AccountView() {
  const me = useAdminMe();
  const [settingUp, setSettingUp] = useState(false);

  if (me.error)
    return (
      <Card>
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      </Card>
    );

  const p = me.data;
  return (
    <>
      <PageHeader title="Account & security" description="Your staff profile and sign-in protection." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          {!p ? (
            <LogoLoader label="" size={40} className="py-8" />
          ) : (
            <div className="flex flex-col items-center text-center">
              <Avatar name={p.fullName ?? p.email} size={72} />
              <h2 className="mt-3 text-lg font-semibold">{p.fullName ?? "Staff member"}</h2>
              <p className="text-sm text-muted">{p.email}</p>
              {p.role && <Badge tone="primary" className="mt-3">{ROLE_LABELS[p.role] ?? p.role}</Badge>}
              <Button className="mt-6 w-full justify-center" icon={<LogOut className="size-4" />} onClick={() => logout()}>
                Sign out
              </Button>
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <KeyRound className="size-4 text-primary" /> Two-factor authentication
                </span>
              }
              description="Protect your account with a time-based code from an authenticator app."
              actions={
                p?.totpEnabled === true ? (
                  <Badge tone="success" dot>Enabled</Badge>
                ) : p?.totpEnabled === false ? (
                  <Badge tone="warning" dot>Not enabled</Badge>
                ) : null
              }
            />
            <div className="p-5">
              {p?.totpEnabled ? (
                <div className="flex items-start gap-3 rounded-lg bg-success-soft p-4 text-sm text-success">
                  <ShieldCheck className="mt-0.5 size-5 shrink-0" />
                  <p>Your account is protected. You&apos;ll be asked for a code from your authenticator app each time you sign in.</p>
                </div>
              ) : settingUp ? (
                <TotpSetup onDone={() => setSettingUp(false)} />
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
                    <ShieldAlert className="mt-0.5 size-5 shrink-0" />
                    <p>
                      Admin accounts can approve drivers, change pricing and view personal data. Enabling 2FA is strongly
                      recommended.
                    </p>
                  </div>
                  <Button variant="primary" icon={<Smartphone className="size-4" />} onClick={() => setSettingUp(true)}>
                    Enable 2FA
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Profile details" />
            <div className="p-5">
              {p ? (
                <KeyValue
                  items={[
                    ["Staff ID", <span key="id" className="font-mono text-xs">{p.id ?? "—"}</span>],
                    ["Email", p.email ?? "—"],
                    ["Role", p.role ? ROLE_LABELS[p.role] ?? p.role : "—"],
                    ["Last login", dateTime(str(p.raw, "lastLoginAt"))],
                    ["Member since", dateTime(str(p.raw, "createdAt"))],
                  ]}
                />
              ) : (
                <LogoLoader label="" size={40} className="py-8" />
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
