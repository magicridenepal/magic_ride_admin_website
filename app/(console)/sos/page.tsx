import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { SosView } from "./sos-view";

export const metadata: Metadata = { title: "SOS alerts" };

export default function SosPage() {
  // The view reads the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading…" fullPage />}>
      <SosView />
    </Suspense>
  );
}
