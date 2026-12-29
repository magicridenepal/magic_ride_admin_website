import { redirect } from "next/navigation";

/** Orders are listed on the Parcels, Rentals and Food pages; only /orders/[id] is a page here. */
export default function Page() {
  redirect("/parcels");
}
