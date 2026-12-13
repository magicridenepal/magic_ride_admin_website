import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_LAST_UPDATED, SUPPORT_PHONE } from "@/lib/legal";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy · Magic Ride" },
  description: "How Magic Ride collects, uses and protects your information.",
  robots: { index: true, follow: true },
};

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-20">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-fg/90">{children}</div>
    </section>
  );
}

const list = "list-disc space-y-1.5 pl-5";

export default function PrivacyPolicyPage() {
  return (
    <article>
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-1 text-sm text-muted">Last updated: {LEGAL_LAST_UPDATED}</p>

      <p className="mt-6 text-[15px] leading-relaxed">
        Magic Ride is a ride-booking app in Nepal that connects passengers with bike and car drivers. This policy explains what
        information we collect, why, who we share it with, and the choices you have.
      </p>

      <Section title="Information we collect">
        <ul className={list}>
          <li>
            <b>Account details:</b> your mobile number (used to log in with a one-time code), your name, and optionally your email
            address and profile photo.
          </li>
          <li>
            <b>Location:</b> your precise location to find your pickup point, show nearby drivers and track your trip.{" "}
            <b>Drivers:</b> while a driver is online, the app collects the driver&apos;s precise location{" "}
            <b>even when the app is closed or not in use</b>, so passengers can be matched with nearby drivers and trips can be
            tracked. A permanent notification is shown while this happens, and it stops as soon as the driver goes offline. See{" "}
            <a href="#location" className="text-primary underline">
              Location data
            </a>{" "}
            below for full details.
          </li>
          <li>
            <b>Trips:</b> pickup and drop-off places, route, distance, time, fare, payment method, ratings and notes you add for the
            driver.
          </li>
          <li>
            <b>Driver verification:</b> for drivers only, identity and vehicle documents (such as licence, ID, vehicle registration
            and vehicle photos) and vehicle details.
          </li>
          <li>
            <b>Safety:</b> emergency contacts you add, and trip details when you share a trip or use SOS.
          </li>
          <li>
            <b>Device information:</b> device model, app version, a device identifier and a push-notification token, used for login
            security and notifications.
          </li>
          <li>
            <b>Saved and recent places:</b> places you save (such as Home and Work) and destinations you search for.
          </li>
        </ul>
      </Section>

      <Section title="Location data" id="location">
        <p>
          Location is the most important data Magic Ride uses, so we explain it separately. Magic Ride never accesses your
          location without first showing an in-app notice that explains what is collected and why, and asking you to tap{" "}
          <b>Accept</b> (drivers) or <b>Continue</b> (passengers). Only then does Android ask for the permission. If
          you tap <b>Deny</b> or <b>Not now</b>, press back or leave the notice, no permission is requested and no location is
          collected. Magic Ride does not use Android&apos;s &ldquo;background location&rdquo; (&ldquo;Allow all the time&rdquo;)
          permission.
        </p>
        <p>
          <b>Passengers (foreground only).</b> Magic Ride collects your precise location to set your pickup point, show nearby
          drivers and track your ride, <b>only while you are using the app</b>. Passengers are never asked for background location.
          You can still book without location by choosing your pickup point on the map.
        </p>
        <p>
          <b>Drivers (only while online).</b> When you tap <b>Go Online Now</b>, Magic Ride collects your precise location to
          enable ride matching with nearby passengers, live trip tracking and accurate fares,{" "}
          <b>even when the app is closed or not in use</b>, for as long as you stay online. Location is never collected when
          you are offline. Before this starts, the app shows a
          &ldquo;Location access required&rdquo; notice, and nothing is collected unless you tap <b>Accept</b>. While you are
          online, Android shows a permanent &ldquo;You are online – sharing your location&rdquo; notification, so you always know
          your location is being collected. It stops as soon as you go offline or log out. If you tap <b>Deny</b>, you stay
          offline.
        </p>
        <ul className={list}>
          <li>
            <b>Who sees it:</b> during a trip, your passenger (or driver) sees your live location on the map. When a driver is online
            without a trip, their position is used only to match them with nearby ride requests and estimate arrival times; it
            is not shown to passengers.
          </li>
          <li>
            <b>Service providers:</b> Google Maps Platform receives map and route requests to draw maps and calculate routes.
          </li>
          <li>
            <b>How long we keep it:</b> while a driver is online without a trip, we keep only the latest position, and it is
            removed within about a minute of going offline. Location points recorded during a trip are deleted automatically after
            90 days. The trip record (pickup, drop-off, distance and fare) is kept as described in &ldquo;How long we keep
            it&rdquo; below.
          </li>
          <li>
            <b>Not used for:</b> advertising, profiling or selling. We do not track you when you are not using the app, unless you
            are a driver who is online.
          </li>
          <li>
            <b>How to stop it:</b> go offline in the app, or change Magic Ride&apos;s location permission at any time in{" "}
            <b>Android Settings → Apps → Magic Ride → Permissions → Location</b>.
          </li>
        </ul>
      </Section>

      <Section title="How we use it">
        <ul className={list}>
          <li>To create your account and log you in.</li>
          <li>To match passengers with nearby drivers, show live trip progress and calculate fares.</li>
          <li>To verify drivers and keep riders and drivers safe (trip sharing, SOS, ratings, support).</li>
          <li>To send ride updates and important notices by push notification or SMS.</li>
          <li>To handle payments, receipts, driver earnings and commission records.</li>
          <li>To prevent fraud and misuse, and to meet legal obligations.</li>
        </ul>
        <p>We do not sell your personal information and we do not show advertising.</p>
      </Section>

      <Section title="Who we share it with">
        <ul className={list}>
          <li>
            <b>Your driver or passenger:</b> during a trip, the other person sees your first name, photo, rating, pickup and drop-off
            and live location (passengers also see the driver&apos;s vehicle and number plate). Phone numbers are shared only while a
            trip is active.
          </li>
          <li>
            <b>Service providers</b> who run parts of the app for us: Google (maps, place search, routes and push notifications
            through Firebase), Cloudinary (photo and document storage), our SMS provider (login codes) and our cloud hosting
            provider. They may only use the data to provide their service to us.
          </li>
          <li>
            <b>Authorities</b> when required by law, or to protect someone&apos;s safety.
          </li>
        </ul>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep your information while your account is active. When you delete your account, we remove your name, email, photo
          and phone number, and delete your saved places, emergency contacts and devices. Trip and payment records are kept in
          anonymised form, because we need them for accounting and legal reasons. Driver verification documents are kept only as
          long as the law requires.
        </p>
      </Section>

      <Section title="Your choices">
        <ul className={list}>
          <li>
            Edit your name, email and photo at any time in <b>Profile → Edit Profile</b>.
          </li>
          <li>
            Turn location or notifications off in your phone settings (some features, such as booking or driving, need location to
            work).
          </li>
          <li>
            Delete your account in the app, or ask us to:{" "}
            <Link href="/account-deletion" className="text-primary underline">
              how to delete your account
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section title="Security">
        <p>Information is sent over encrypted connections (HTTPS) and access is limited to people who need it to run the service.</p>
      </Section>

      <Section title="Children">
        <p>Magic Ride is not intended for anyone under 18.</p>
      </Section>

      <Section title="Changes">
        <p>We may update this policy. We will change the date above and, for important changes, tell you in the app.</p>
      </Section>

      <Section title="Contact">
        <p>
          Questions or requests: call Magic Ride support at <b>{SUPPORT_PHONE}</b>, or use <b>Profile → Help &amp; Support</b> in the
          app.
        </p>
      </Section>
    </article>
  );
}
