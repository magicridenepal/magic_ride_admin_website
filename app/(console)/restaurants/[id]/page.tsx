import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { RestaurantView } from "./restaurant-view";

export const metadata: Metadata = { title: "Restaurant" };

export default function Page() {
  return (
    <Suspense fallback={<LogoLoader label="Loading…" fullPage />}>
      <RestaurantView />
    </Suspense>
  );
}
