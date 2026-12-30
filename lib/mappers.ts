/**
 * Field mappers for admin API entities.
 *
 * The OpenAPI spec documents request bodies but not admin response bodies, so every screen
 * reads entities through these helpers. If the backend's field names change, fix them here.
 */
import type { AnyRecord } from "./api";
import { humanize, num, pick, str } from "./format";

/** What riders book. The server calls Economy "car". */
export const RIDE_TYPES = ["bike", "car", "comfort"] as const;
export type RideType = (typeof RIDE_TYPES)[number];
const RIDE_TYPE_LABELS: Record<string, string> = { bike: "Bike", car: "Economy", comfort: "Comfort" };
export const rideTypeLabel = (type: string) => RIDE_TYPE_LABELS[type] ?? type;

export const rideMap = {
  id: (r: unknown) => str(r, "id", "rideId"),
  status: (r: unknown) => str(r, "status", "state"),
  vehicleType: (r: unknown) => str(r, "vehicleType", "vehicle_type", "vehicle.vehicleType", "vehicle.type"),
  payment: (r: unknown) => str(r, "paymentMethod", "payment_method", "payment.method"),
  paymentStatus: (r: unknown) => str(r, "paymentStatus", "payment.status"),
  pickup: (r: unknown) =>
    str(r, "pickup.address", "pickupAddress", "pickup_address", "origin.address", "from.address"),
  destination: (r: unknown) =>
    str(r, "destination.address", "dropoff.address", "destinationAddress", "dropoffAddress", "to.address"),
  pickupLatLng: (r: unknown) => latLng(pick(r, "pickup", "origin", "from")),
  destinationLatLng: (r: unknown) => latLng(pick(r, "destination", "dropoff", "to")),
  total: (r: unknown) =>
    num(r, "fare.total", "fare.total.amount", "fareTotal", "totalFare", "total", "fare.finalTotal", "finalFare", "fare", "estimatedFare", "fare.estimated"),
  /** What the rider was quoted. Shown as "about Rs …" until the ride has a final price. */
  estimate: (r: unknown) => num(r, "fareEstimate.amount", "fareEstimate"),
  distanceM: (r: unknown) => num(r, "distanceM", "distance_m", "distanceMeters", "fare.distanceM"),
  durationS: (r: unknown) => num(r, "durationS", "duration_s", "durationSeconds", "fare.durationS"),
  createdAt: (r: unknown) => str(r, "createdAt", "created_at", "requestedAt"),
  passengerName: (r: unknown) =>
    str(r, "passenger.fullName", "passenger.name", "passengerName", "rider.fullName", "user.fullName", "passenger.firstName"),
  passengerPhone: (r: unknown) => str(r, "passenger.phone", "passengerPhone", "rider.phone", "user.phone"),
  passengerId: (r: unknown) => str(r, "passenger.id", "passengerId", "riderId", "userId"),
  driverName: (r: unknown) => str(r, "driver.fullName", "driver.name", "driverName", "driver.user.fullName"),
  driverPhone: (r: unknown) => str(r, "driver.phone", "driverPhone", "driver.user.phone"),
  driverId: (r: unknown) => str(r, "driver.id", "driverId"),
};

export const userMap = {
  id: (u: unknown) => str(u, "id", "userId"),
  name: (u: unknown) => str(u, "fullName", "full_name", "name"),
  phone: (u: unknown) => str(u, "phone", "phoneNumber"),
  email: (u: unknown) => str(u, "email"),
  gender: (u: unknown) => {
    const g = str(u, "gender");
    return g ? g[0].toUpperCase() + g.slice(1) : undefined;
  },
  birthDate: (u: unknown) => str(u, "dateOfBirth"),
  role: (u: unknown) => str(u, "role", "roles.0", "type"),
  status: (u: unknown) => str(u, "status", "state"),
  avatar: (u: unknown) => str(u, "photoUrl", "avatarUrl", "photo.url"),
  createdAt: (u: unknown) => str(u, "createdAt", "created_at", "joinedAt"),
  isBlocked: (u: unknown) => {
    const s = str(u, "status");
    const b = pick(u, "isBlocked", "blocked");
    return b === true || /block|suspend|ban/i.test(s ?? "");
  },
};

export const driverMap = {
  id: (d: unknown) => str(d, "id", "driverId"),
  name: (d: unknown) => str(d, "fullName", "user.fullName", "name", "user.name"),
  phone: (d: unknown) => str(d, "phone", "user.phone"),
  email: (d: unknown) => str(d, "email", "user.email"),
  avatar: (d: unknown) => str(d, "photoUrl", "user.photoUrl", "avatarUrl"),
  city: (d: unknown) => str(d, "city"),
  license: (d: unknown) => str(d, "licenseNumber", "license_number"),
  licenseExpiry: (d: unknown) => str(d, "licenseExpiry", "license_expiry"),
  kycStatus: (d: unknown) => str(d, "kycStatus", "kyc_status", "kyc.status"),
  online: (d: unknown) => pick<boolean>(d, "isOnline", "online", "availability.online"),
  rating: (d: unknown) => num(d, "rating", "ratingAvg", "avgRating", "stats.rating"),
  trips: (d: unknown) => num(d, "totalRides", "ridesCount", "tripsCount", "stats.rides"),
  createdAt: (d: unknown) => str(d, "createdAt", "created_at"),
  submittedAt: (d: unknown) => str(d, "kycSubmittedAt", "submittedAt", "kyc.submittedAt"),
  vehicles: (d: unknown) => (pick<AnyRecord[]>(d, "vehicles") ?? (pick<AnyRecord>(d, "vehicle") ? [pick<AnyRecord>(d, "vehicle")!] : [])),
  documents: (d: unknown) => pick<AnyRecord[]>(d, "documents", "kyc.documents", "docs") ?? [],
  rejectionReasons: (d: unknown) => pick<string[]>(d, "kycRejectionReasons", "rejectionReasons", "kyc.reasons"),
};

export const docMap = {
  id: (d: unknown) => str(d, "id"),
  type: (d: unknown) => str(d, "docType", "doc_type", "type"),
  status: (d: unknown) => str(d, "status"),
  mediaId: (d: unknown) => str(d, "mediaId", "media_id", "media.id"),
  url: (d: unknown) => str(d, "url", "media.url", "secureUrl"),
  expiresOn: (d: unknown) => str(d, "expiresOn", "expires_on"),
  reason: (d: unknown) => str(d, "rejectionReason", "reason"),
};

export const sosMap = {
  id: (s: unknown) => str(s, "id"),
  status: (s: unknown) => str(s, "status"),
  rideId: (s: unknown) => str(s, "rideId", "ride.id"),
  note: (s: unknown) => str(s, "note", "message"),
  lat: (s: unknown) => num(s, "lat", "location.lat"),
  lng: (s: unknown) => num(s, "lng", "location.lng"),
  createdAt: (s: unknown) => str(s, "createdAt", "created_at", "raisedAt"),
  resolvedAt: (s: unknown) => str(s, "resolvedAt", "resolved_at"),
  resolutionNotes: (s: unknown) => str(s, "resolutionNote", "resolutionNotes", "notes", "resolution.notes"),
  reporterName: (s: unknown) =>
    str(s, "reporter.fullName", "user.fullName", "passenger.fullName", "raisedBy.fullName", "reporterName"),
  reporterPhone: (s: unknown) => str(s, "reporter.phone", "user.phone", "passenger.phone", "raisedBy.phone"),
  reporterRole: (s: unknown) => str(s, "reporterRole", "raisedByRole", "role"),
};

export function latLng(v: unknown): { lat: number; lng: number } | undefined {
  const lat = num(v, "lat", "latitude");
  const lng = num(v, "lng", "lon", "longitude");
  if (lat !== undefined && lng !== undefined) return { lat, lng };
  const coords = pick<number[]>(v, "coordinates");
  if (Array.isArray(coords) && coords.length >= 2) return { lng: coords[0], lat: coords[1] };
  return undefined;
}

export function km(meters: number | undefined) {
  return meters === undefined ? "—" : `${(meters / 1000).toFixed(1)} km`;
}

export function minutes(seconds: number | undefined) {
  return seconds === undefined ? "—" : `${Math.round(seconds / 60)} min`;
}

/** Backend Ride.status values (the server matches them exactly, upper-cased). Shown with statusLabel(). */
export const RIDE_STATUSES = [
  "requested",
  "searching",
  "accepted",
  "driver_arriving",
  "arrived",
  "in_progress",
  "completed",
  "cancelled_by_passenger",
  "cancelled_by_driver",
  "no_driver_found",
  "expired",
];

/** Backend Driver.kyc_status values. "pending" = submitted and waiting for review; "draft" = not submitted yet. */
export const KYC_STATUSES = ["pending", "draft", "approved", "rejected", "suspended"];
export const KYC_LABELS: Record<string, string> = {
  pending: "Waiting for check",
  draft: "Not sent yet",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Banned",
};

/** Reasons the rider and driver apps send when a ride is cancelled. */
export function cancelReason(r: unknown): string | undefined {
  const code = str(r, "cancelReason", "cancellation.reasonCode", "cancelReasonCode");
  if (!code) return undefined;
  // Stored as "reason_code: what the person typed"
  const [reason, ...comment] = code.split(": ");
  return [humanize(reason.toLowerCase()), ...comment].join(": ");
}

export function docLabel(type: string | undefined): string {
  if (!type) return "Document";
  return DOC_LABELS[type.toLowerCase()] ?? humanize(type.toLowerCase());
}

const DOC_LABELS: Record<string, string> = {
  national_id: "Citizenship or national ID",
  citizenship: "Citizenship",
  license: "Driving licence",
  driving_license: "Driving licence",
  bluebook: "Bluebook (vehicle paper)",
  insurance: "Vehicle insurance",
  vehicle_photo: "Photo of the vehicle",
  profile_photo: "Photo of the driver",
  selfie: "Photo of the driver",
};
