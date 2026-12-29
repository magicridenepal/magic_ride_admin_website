import type { Metadata } from "next";
import { RentalsView } from "./rentals-view";

export const metadata: Metadata = { title: "Rentals" };

export default function Page() {
  return <RentalsView />;
}
