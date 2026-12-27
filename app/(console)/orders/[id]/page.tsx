import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { OrderDetailView } from "./order-detail-view";

export const metadata: Metadata = { title: "Order details" };

export default function Page() {
  return (
    <Suspense fallback={<LogoLoader label="Loading…" fullPage />}>
      <OrderDetailView />
    </Suspense>
  );
}
