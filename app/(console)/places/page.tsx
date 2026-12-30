import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { PlacesView } from "./places-view";

export const metadata: Metadata = { title: "Missing places" };

export default function PlacesPage() {
  // The view reads the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading…" fullPage />}>
      <PlacesView />
    </Suspense>
  );
}
