import type { Metadata } from "next";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#0d0f1c] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 size-[520px] rounded-full bg-[#5b4bf5] opacity-30 blur-[120px]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-20 size-[420px] rounded-full bg-[#14b8a6] opacity-20 blur-[120px]"
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo size={44} />
          <span className="text-lg font-semibold">Magic Ride</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Run every ride, driver and rupee from one console.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/60">
            Approve drivers, respond to SOS alerts in real time, tune pricing per vehicle type and keep a
            full audit trail of every action your team takes.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4 text-sm">
            {[
              ["Live", "Driver map"],
              ["KYC", "Review queue"],
              ["Audit", "Every change"],
            ].map(([a, b]) => (
              <div key={a} className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <p className="font-semibold">{a}</p>
                <p className="text-white/55">{b}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/40">Authorised staff only. All activity is logged.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <LoginForm />
      </section>
    </div>
  );
}
