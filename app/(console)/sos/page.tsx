import type { Metadata } from "next";
import { SosView } from "./sos-view";

export const metadata: Metadata = { title: "SOS alerts" };

export default function SosPage() {
  return <SosView />;
}
