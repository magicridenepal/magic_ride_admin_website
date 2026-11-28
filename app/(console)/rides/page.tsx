import type { Metadata } from "next";
import { RidesView } from "./rides-view";

export const metadata: Metadata = { title: "Rides" };

export default function RidesPage() {
  return <RidesView />;
}
