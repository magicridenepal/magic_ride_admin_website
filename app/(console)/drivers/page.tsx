import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { DriversView } from "./drivers-view";

export const metadata: Metadata = { title: "Drivers & KYC" };

export default function DriversPage() {
  // The view reads ?q= / ?phone= from the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading drivers…" fullPage />}>
      <DriversView />
    </Suspense>
  );
}
