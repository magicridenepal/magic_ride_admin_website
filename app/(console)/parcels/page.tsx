import type { Metadata } from "next";
import { ParcelsView } from "./parcels-view";

export const metadata: Metadata = { title: "Parcels" };

export default function Page() {
  return <ParcelsView />;
}
