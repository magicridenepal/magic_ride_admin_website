import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { RidesView } from "./rides-view";

export const metadata: Metadata = { title: "Rides" };

export default function RidesPage() {
  // The view reads ?q= / ?phone= from the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading rides…" fullPage />}>
      <RidesView />
    </Suspense>
  );
}
