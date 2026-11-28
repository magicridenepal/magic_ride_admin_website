import type { Metadata } from "next";
import { DriversView } from "./drivers-view";

export const metadata: Metadata = { title: "Drivers & KYC" };

export default function DriversPage() {
  return <DriversView />;
}
