import type { Metadata } from "next";
import { RestaurantsView } from "./restaurants-view";

export const metadata: Metadata = { title: "Restaurants" };

export default function Page() {
  return <RestaurantsView />;
}
