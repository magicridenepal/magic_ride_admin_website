import type { Metadata } from "next";
import { PricingView } from "./pricing-view";

export const metadata: Metadata = { title: "Prices" };

export default function PricingPage() {
  return <PricingView />;
}
