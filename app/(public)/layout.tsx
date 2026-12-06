import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { SUPPORT_PHONE } from "@/lib/legal";

/**
 * Public pages (no login): privacy policy and account deletion.
 * Linked from Google Play and from the Magic Ride mobile app; proxy.ts lets these paths through.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-4">
          <BrandLogo size={36} />
          <span className="text-lg font-semibold">Magic Ride</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">{children}</main>
      <footer className="mx-auto max-w-3xl px-5 pb-12 text-sm text-muted">
        <nav className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6">
          <Link href="/privacy" className="hover:text-fg">
            Privacy policy
          </Link>
          <Link href="/account-deletion" className="hover:text-fg">
            Delete your account
          </Link>
          <span>Support: {SUPPORT_PHONE}</span>
        </nav>
      </footer>
    </div>
  );
}
