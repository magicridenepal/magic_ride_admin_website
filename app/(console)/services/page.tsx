import type { Metadata } from "next";
import { ServicesView } from "./services-view";

export const metadata: Metadata = { title: "Parcel, rental and food prices" };

export default function Page() {
  return <ServicesView />;
}
