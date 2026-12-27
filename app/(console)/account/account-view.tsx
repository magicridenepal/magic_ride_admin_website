"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, logout, type AnyRecord } from "@/lib/api";
import { dateTime, str } from "@/lib/format";
import { ROLE_LABELS, useAdminMe, useClientValue } from "@/lib/hooks";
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
    onError: (e: Error) => toast.error("Couldn't start setting up the code", { description: e.message }),
  });

  const enable = useMutation({
    mutationFn: () => api.post("auth/totp/enable", { code }),
    onSuccess: () => {
      toast.success("2-step sign-in is now on", { description: "From now on you'll type a 6-digit code from your phone each time you sign in." });
      qc.invalidateQueries({ queryKey: ["admin-me"] });
      onDone();
    },
    onError: (e: Error) => toast.error("That code didn't work", { description: e.message }),
  });

  useEffect(() => {
    const value = uri ?? (secret ? `otpauth://totp/MagicRide%20Admin?secret=${secret}&issuer=MagicRide` : null);
    if (!value) return;
    QRCode.toDataURL(value, { margin: 1, width: 220 }).then(setQr).catch(() => setQr(null));
  }, [uri, secret]);

  if (!secret && !uri) {
    return (
      <Button variant="primary" icon={<Smartphone className="size-4" />} loading={setup.isPending} onClick={() => setup.mutate()}>
        Turn on 2-step sign-in
      </Button>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="Square code to scan with your phone" width={180} height={180} className="rounded-lg border border-border bg-white p-2" />
        ) : (
          <div className="flex size-[180px] items-center justify-center rounded-lg border border-border text-primary">
            <LogoSpinner size={44} label="Loading QR code" />
          </div>
        )}
      </div>
      <div className="space-y-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Install a code app on your phone, for example Google Authenticator.</li>
          <li>In the app, scan this square code. If you can&apos;t scan it, type the key shown below it.</li>
          <li>Type the 6-digit code the app shows, then press the button.</li>
        </ol>
        {secret && (
          <div className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm">
            <span className="break-all">{secret}</span>
            <CopyButton value={secret} />
          </div>
        )}
        <div className="flex items-end gap-2">
          <Field label="6-digit code" className="w-44">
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
            Check code and turn on
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AccountView() {
  const me = useAdminMe();
  const mounted = useClientValue(() => true, false);
  const [settingUp, setSettingUp] = useState(false);

  if (me.error)
    return (
      <Card>
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      </Card>
    );

  // The sidebar may already have loaded the profile when this part hydrates; the server never has it.
  const p = mounted ? me.data : undefined;
  return (
    <>
      <PageHeader title="My account" description="Your details, and extra protection for your sign-in." />
      <div className="grid items-start gap-6 lg:grid-cols-3">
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
                  <KeyRound className="size-4 text-primary" /> 2-step sign-in
                </span>
              }
              description="After your password, you also type a 6-digit code from your phone. Even if someone learns your password, they can't sign in."
              actions={
                p?.totpEnabled === true ? (
                  <Badge tone="success" dot>On</Badge>
                ) : p?.totpEnabled === false ? (
                  <Badge tone="warning" dot>Off</Badge>
                ) : null
              }
            />
            <div className="p-5">
              {p?.totpEnabled ? (
                <div className="flex items-start gap-3 rounded-lg bg-success-soft p-4 text-sm text-success">
                  <ShieldCheck className="mt-0.5 size-5 shrink-0" />
                  <p>2-step sign-in is on. Each time you sign in, you&apos;ll type the 6-digit code from your phone.</p>
                </div>
              ) : settingUp ? (
                <TotpSetup onDone={() => setSettingUp(false)} />
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
                    <ShieldAlert className="mt-0.5 size-5 shrink-0" />
                    <p>
                      Staff accounts can approve drivers, change prices and see people&apos;s phone numbers. Please turn on
                      2-step sign-in so nobody else can use your account.
                    </p>
                  </div>
                  <Button variant="primary" icon={<Smartphone className="size-4" />} onClick={() => setSettingUp(true)}>
                    Turn on 2-step sign-in
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="My details" />
            <div className="p-5">
              {p ? (
                <KeyValue
                  items={[
                                        ["Name", p.fullName ?? "—"],
                    ["Email", p.email ?? "—"],
                    ["Role", p.role ? ROLE_LABELS[p.role] ?? p.role : "—"],
                    ...(str(p.raw, "lastLoginAt") ? [["Last signed in", dateTime(str(p.raw, "lastLoginAt"))] as [string, string]] : []),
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
