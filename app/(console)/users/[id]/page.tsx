import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/ui/page-skeleton";
import { UserDetailView } from "./user-detail-view";

export const metadata: Metadata = { title: "User account" };

export default function Page() {
  return (
    <Suspense fallback={<DetailSkeleton label="Loading account…" />}>
      <UserDetailView />
    </Suspense>
  );
}
