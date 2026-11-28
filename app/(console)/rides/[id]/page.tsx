import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/ui/page-skeleton";
import { RideDetailView } from "./ride-detail-view";

export const metadata: Metadata = { title: "Ride details" };

export default function RideDetailPage() {
  return (
    <Suspense fallback={<DetailSkeleton label="Loading ride…" />}>
      <RideDetailView />
    </Suspense>
  );
}
