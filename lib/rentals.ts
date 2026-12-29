import type { Tone } from "@/components/ui/primitives";

/** Things customers rent without a driver. Amounts are paisa, like everywhere in the API. */
export interface Amount {
  amount: number;
  currency: string;
}
export type RentalUnit = "hour" | "day" | "month";
export type RentalPrices = Record<RentalUnit, Amount | null>;

export interface RentalType {
  id: string;
  name: string;
  icon: string;
  bringNote: string | null;
  position: number;
  isActive: boolean;
  items: number;
}

export interface RentalItem {
  id: string;
  type: { id: string; name: string; icon: string; isActive: boolean };
  name: string;
  description: string | null;
  photoUrls: string[];
  address: string;
  lat: number;
  lng: number;
  phone: string;
  prices: RentalPrices;
  deposit: Amount;
  quantity: number;
  isActive: boolean;
  /** Someone else's thing that we rent out for them. */
  owner?: { name: string; phone: string; percent: number | null } | null;
  openBookings: number;
}

export interface RentalBooking {
  id: string;
  status: string;
  unit: RentalUnit;
  length: number;
  startsAt: string;
  endsAt: string;
  total: Amount;
  deposit: Amount;
  note: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  createdAt: string;
  confirmedAt: string | null;
  handedOverAt: string | null;
  returnedAt: string | null;
  cancelledAt: string | null;
  isLate: boolean;
  item: { id: string; name: string; photoUrl: string | null; phone: string; place: { address: string }; type: { name: string; bringNote: string | null } };
  customer: { id: string; fullName: string | null; phone: string };
  owner?: { name: string; phone: string; gets: Amount | null } | null;
}

export const ICON_LABELS: Record<string, string> = {
  cycle: "Cycle",
  bike: "Motorbike",
  scooter: "Scooter",
  car: "Car",
  van: "Van",
  truck: "Truck",
  room: "Room",
  house: "House",
  tent: "Tent",
  camera: "Camera",
  tools: "Tools",
  other: "Anything else",
};

export const BOOKING_STATUS: Record<string, [string, Tone]> = {
  REQUESTED: ["Needs your answer", "danger"],
  CONFIRMED: ["Confirmed", "info"],
  ACTIVE: ["With the customer", "warning"],
  COMPLETED: ["Returned", "success"],
  CANCELLED: ["Cancelled", "neutral"],
  EXPIRED: ["Not answered in time", "neutral"],
};

/** The longest rental for each unit; the server checks the same. */
export const MAX_LENGTH: Record<RentalUnit, number> = { hour: 23, day: 30, month: 12 };
export const lengthText = (length: number, unit: RentalUnit) => `${length} ${unit}${length === 1 ? "" : "s"}`;
export const canEditRentals = (role?: string) => role === "super_admin" || role === "operations";
