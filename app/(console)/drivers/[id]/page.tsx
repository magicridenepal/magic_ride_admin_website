import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/ui/page-skeleton";
import { DriverDetailView } from "./driver-detail-view";

export const metadata: Metadata = { title: "Driver" };

export default function DriverDetailPage() {
  return (
    <Suspense fallback={<DetailSkeleton label="Loading driver…" />}>
      <DriverDetailView />
    </Suspense>
  );
}
