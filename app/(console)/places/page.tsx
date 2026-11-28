import type { Metadata } from "next";
import { PlacesView } from "./places-view";

export const metadata: Metadata = { title: "Missing places" };

export default function PlacesPage() {
  return <PlacesView />;
}
