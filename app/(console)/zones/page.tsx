import type { Metadata } from "next";
import { ZonesView } from "./zones-view";

export const metadata: Metadata = { title: "Areas" };

export default function ZonesPage() {
  return <ZonesView />;
}
