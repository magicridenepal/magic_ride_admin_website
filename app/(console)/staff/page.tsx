import type { Metadata } from "next";
import { StaffView } from "./staff-view";

export const metadata: Metadata = { title: "Staff accounts" };

export default function StaffPage() {
  return <StaffView />;
}
