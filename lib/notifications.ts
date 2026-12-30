import type { AnyRecord } from "./api";

export interface StaffNotice {
  id: string;
  type: string;
  title: string;
  body: string;
  targetId: string | null;
  person: { id: string; fullName: string | null; phone: string | null; deleted: boolean } | null;
  read: boolean;
  createdAt: string;
}

/** The page about this one thing. */
export function noticeHref({ type, targetId: id }: StaffNotice): string {
  if (type === "sos.new") return `/sos?alert=${id}`;
  if (type === "user.new" || type === "driver.new") return `/users/${id}`;
  if (type === "driver.documents") return `/drivers/${id}`;
  if (type.startsWith("order.")) return `/orders/${id}`;
  if (type.startsWith("rental.")) return `/rentals?booking=${id}`;
  if (type.startsWith("ride.")) return `/rides/${id}`;
  if (type === "place.new") return `/places?place=${id}`;
  return "/notifications";
}

/** Second line: who it is about, and the details. */
export function noticeText(n: StaffNotice): string {
  const who = !n.person
    ? ""
    : n.person.deleted
      ? "Account deleted"
      : [n.person.fullName, n.person.phone].filter(Boolean).join(", ");
  return [who, n.body].filter(Boolean).join(" · ");
}

/** Every ride would pop up all day long: these are only listed, without a pop-up or sound. */
export const QUIET_TYPES = new Set(["ride.new"]);

/** Lists that show the new thing, so an open page updates by itself. */
export const NOTICE_LISTS = ["list", "sos-open-count", "orders-to-confirm", "rental-summary", "dashboard-summary", "dash-kyc", "dash-sos"];

export const asNotice = (r: AnyRecord) => r as unknown as StaffNotice;
