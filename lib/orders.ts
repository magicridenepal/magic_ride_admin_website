import type { Tone } from "@/components/ui/primitives";
import { api } from "./api";

/** Parcel, rental and food orders. Amounts are paisa, like everywhere in the API. */
export type OrderKind = "parcel" | "rental" | "food";
export interface Amount {
  amount: number;
  currency: string;
}
export interface OrderPlace {
  lat: number;
  lng: number;
  address?: string | null;
}

export interface Order {
  id: string;
  kind: OrderKind;
  status: string;
  vehicleType: string;
  pickup: OrderPlace;
  dropoff: OrderPlace | null;
  distanceMeters: number | null;
  details: {
    size?: string;
    category?: string;
    fragile?: boolean;
    payer?: "me" | "receiver";
    unit?: "hour" | "day";
    length?: number;
    directions?: string | null;
  };
  note: string | null;
  receiver: { name: string; phone: string } | null;
  restaurant: { id: string; name: string; phone: string | null } | null;
  /** The customer hands this parcel in at our office. */
  office?: { id: string; name: string; address: string; phone: string | null } | null;
  items: { name: string; price: Amount; quantity: number }[];
  startsAt: string | null;
  endsAt: string | null;
  price: Amount;
  goodsTotal: Amount;
  total: Amount;
  commission: Amount;
  earnings: Amount;
  placedAt: string;
  cancelledBy: string | null;
  cancelReason: string | null;
  code: string | null;
  customer: { id: string; fullName: string | null; phone: string };
  driver: { id: string; fullName: string | null; phone: string | null; photoUrl: string | null } | null;
  vehicle: { make?: string; model?: string; color?: string; plateNumber?: string } | null;
  timeline?: { from: string | null; to: string; actorType: string; note: string | null; at: string }[];
}

/** A Magic Ride office where customers hand in parcels. */
export interface ParcelOffice {
  id: string;
  name: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
  opensAt: string;
  closesAt: string;
  isOpenNow: boolean;
  isActive: boolean;
}

/** What is waiting for staff; one shared query, key ["orders-to-confirm"]. */
export interface OrderCounts {
  toConfirm: number;
  parcelsComing?: number;
  parcelsToSend?: number;
}
export const getOrderCounts = async () => (await api.get<OrderCounts>("orders/summary")).data;

export interface Dish {
  id: string;
  section: string;
  name: string;
  description: string | null;
  price: Amount;
  photoUrl: string | null;
  isVeg: boolean;
  isAvailable: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisines: string[];
  phone: string;
  address: string;
  lat: number;
  lng: number;
  photoUrl: string | null;
  opensAt: string;
  closesAt: string;
  isOpenNow: boolean;
  deliveryFee: Amount;
  deliveryMinutes: number | null;
  maxDistanceKm: number;
  isActive: boolean;
  /** In the list */
  dishes?: number;
  /** On the restaurant's own page */
  menu?: Dish[];
}

/** The page in the menu that lists this kind of order. */
export const KIND_PAGES: Record<OrderKind, { href: string; label: string }> = {
  parcel: { href: "/parcels", label: "All parcels" },
  rental: { href: "/rentals", label: "All rentals" },
  food: { href: "/restaurants", label: "All food orders" },
};
export const KIND_LABELS: Record<OrderKind, string> = { parcel: "Parcel", rental: "Rental", food: "Food" };

/** Which statuses an order of this kind can have, for the filter. */
export const orderStatuses = (kind: OrderKind) => [
  ...(kind === "parcel" ? ["PLACED", "AT_OFFICE"] : kind === "food" ? ["PLACED"] : []),
  "OPEN", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "EXPIRED",
];
const STATUS: Record<string, [string, Tone]> = {
  PLACED: ["Call the restaurant", "danger"],
  AT_OFFICE: ["In our office, send it", "danger"],
  OPEN: ["Looking for driver", "warning"],
  ACCEPTED: ["Driver accepted", "info"],
  IN_PROGRESS: ["On the way", "info"],
  COMPLETED: ["Completed", "success"],
  CANCELLED: ["Cancelled", "neutral"],
  EXPIRED: ["Ran out of time", "neutral"],
};
export const orderStatus = (status: string, kind?: OrderKind): { label: string; tone: Tone } => {
  if (status === "PLACED" && kind === "parcel") return { label: "Customer brings it", tone: "warning" };
  const [label, tone] = STATUS[status] ?? [status, "neutral"];
  return { label: status === "IN_PROGRESS" && kind === "rental" ? "Rental running" : label, tone };
};
export const isActiveOrder = (status: string) => ["PLACED", "AT_OFFICE", "OPEN", "ACCEPTED", "IN_PROGRESS"].includes(status);

export const lengthText = (d: Order["details"]) => `${d.length ?? 0} ${d.unit ?? "hour"}${d.length === 1 ? "" : "s"}`;
