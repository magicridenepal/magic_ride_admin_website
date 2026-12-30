import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { RentalsView } from "./rentals-view";

export const metadata: Metadata = { title: "Rentals" };

export default function Page() {
  // The view reads the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading…" fullPage />}>
      <RentalsView />
    </Suspense>
  );
}
