import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "User accounts" };

export default function UsersPage() {
  // The view reads ?q= / ?phone= from the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<LogoLoader label="Loading users…" fullPage />}>
      <UsersView />
    </Suspense>
  );
}
