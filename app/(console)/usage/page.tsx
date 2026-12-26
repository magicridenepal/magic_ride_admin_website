import type { Metadata } from "next";
import { UsageView } from "./usage-view";

export const metadata: Metadata = { title: "Service costs" };

export default function UsagePage() {
  return <UsageView />;
}
