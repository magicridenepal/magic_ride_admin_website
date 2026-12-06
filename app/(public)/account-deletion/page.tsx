import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_LAST_UPDATED, SUPPORT_PHONE } from "@/lib/legal";

export const metadata: Metadata = {
  title: { absolute: "Delete your account · Magic Ride" },
  description: "How to delete your Magic Ride account and what happens to your data.",
  robots: { index: true, follow: true },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-fg/90">{children}</div>
    </section>
  );
}

const list = "list-disc space-y-1.5 pl-5";

export default function AccountDeletionPage() {
  return (
    <article>
      <h1 className="text-3xl font-semibold tracking-tight">Delete your account</h1>
      <p className="mt-1 text-sm text-muted">Last updated: {LEGAL_LAST_UPDATED}</p>

      <p className="mt-6 text-[15px] leading-relaxed">
        You can delete your Magic Ride account and the personal information linked to it at any time.
      </p>

      <Section title="Delete it in the app">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Open Magic Ride and log in.</li>
          <li>
            Go to <b>Profile → Edit Profile</b>.
          </li>
          <li>
            Scroll down and tap <b>Delete Account</b>, then confirm.
          </li>
        </ol>
        <p className="text-muted">Finish or cancel any ride in progress first: an account can&apos;t be deleted during an active trip.</p>
      </Section>

      <Section title="Can't use the app?">
        <p>
          Call Magic Ride support at <b>{SUPPORT_PHONE}</b> from the phone number on your account and ask us to delete it. We will
          confirm it is you and delete the account within 7 days.
        </p>
      </Section>

      <Section title="What is deleted">
        <ul className={list}>
          <li>Your name, email address, profile photo and phone number</li>
          <li>Saved places (Home, Work and others) and emergency contacts</li>
          <li>Your registered devices and push-notification tokens, and you are logged out everywhere</li>
        </ul>
      </Section>

      <Section title="What is kept">
        <ul className={list}>
          <li>
            Trip and payment records, in anonymised form (no longer linked to your name or phone number), for accounting and legal
            reasons.
          </li>
          <li>For drivers: verification documents, for as long as the law requires, then they are deleted.</li>
        </ul>
        <p>
          See our{" "}
          <Link href="/privacy" className="text-primary underline">
            privacy policy
          </Link>{" "}
          for more details.
        </p>
      </Section>
    </article>
  );
}
