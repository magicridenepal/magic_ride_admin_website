import type { Metadata } from "next";
import { RentalsView } from "./rentals-view";

export const metadata: Metadata = { title: "Things to rent" };

export default function Page() {
  return <RentalsView />;
}
