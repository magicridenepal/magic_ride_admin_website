import type { Metadata } from "next";
import { OrdersView } from "./orders-view";

export const metadata: Metadata = { title: "Parcel, rental and food orders" };

export default function Page() {
  return <OrdersView />;
}
