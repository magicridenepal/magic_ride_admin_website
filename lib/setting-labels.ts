/**
 * Plain-language names and help text for platform settings, so the Settings page
 * reads like a form, not a config file. Keys are matched in snake_case
 * (the API may send them camelCased).
 */

export interface SettingInfo {
  label: string;
  help: string;
  /** Shown after number inputs. */
  unit?: string;
  /** Stored in paisa, shown and typed in rupees. */
  rupees?: boolean;
  /** Friendly names for the keys inside a grouped (object) setting. */
  parts?: Record<string, string>;
  /** Unit for each number inside a grouped setting. */
  partUnit?: string;
}

export const SETTING_INFO: Record<string, SettingInfo> = {
  search_radius_km: {
    label: "How far to look for drivers",
    help: "Riders are only matched with drivers within this distance of the pickup.",
    unit: "km",
  },
  offer_timeout_seconds: {
    label: "Time for a driver to accept",
    help: "How long a ride request stays on a driver's screen before it goes to the next driver.",
    unit: "seconds",
  },
  max_offers: {
    label: "Drivers to try per ride",
    help: "How many drivers are asked, one after another, before the rider is told no driver was found.",
    unit: "drivers",
  },
  search_timeout_seconds: {
    label: "Total time to find a driver",
    help: "After this long without a driver accepting, the search stops and the rider is told no driver was found.",
    unit: "seconds",
  },
  estimate_ttl_seconds: {
    label: "How long a price quote is valid",
    help: "A rider must book within this time after seeing the price, or the app gets a fresh price.",
    unit: "seconds",
  },
  free_cancel_seconds: {
    label: "Free cancellation time",
    help: "A rider can cancel for free within this time after a driver accepts. After that the cancellation charge applies.",
    unit: "seconds",
  },
  driver_stale_seconds: {
    label: "Hide silent drivers after",
    help: "If a driver's app stops sending its location for this long, riders stop seeing that driver.",
    unit: "seconds",
  },
  min_app_version: {
    label: "Oldest app version allowed",
    help: "People using an older app version are asked to update. Example: 1.2.0. Use 0.0.0 to allow every version.",
  },
  currency: {
    label: "Currency",
    help: "Currency code used for all prices. Keep NPR.",
  },
  max_per_km_paisa: {
    label: "Highest price per km",
    help: "Government limit per km for each vehicle. Prices above this can't be saved on the Prices page. Leave empty for no limit.",
    rupees: true,
    parts: { bike: "Bike", car: "Car (Economy and Comfort)" },
    partUnit: "Rs per km",
  },
  bargaining: {
    label: "Price bargaining",
    help: "Let riders change the price themselves before they book. The driver sees the rider's price and decides whether to accept.",
  },
  feature_flags: {
    label: "Features",
    help: "Turn app features on or off for everyone.",
    parts: { wallet: "Wallet (riders keep money in the app)", gateway: "Online payment (eSewa / Khalti)" },
  },
  monthly_budget_usd: {
    label: "Monthly spending limits",
    help: "Highest amount to spend each month on each outside service. Shown in US dollars.",
    parts: {
      google_places: "Google place search",
      google_routes: "Google routes and travel times",
      google_geocode: "Google address lookup",
      sms: "SMS (login codes)",
      cloudinary: "Photo storage (Cloudinary)",
    },
    partUnit: "USD",
  },
};

export const toSnake = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/** Setting names back to the server's own spelling, inside groups too (the API sends them camelCased). */
export function toServerNames(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toServerNames);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [toSnake(k), toServerNames(v)]));
}

export const settingInfo = (key: string): SettingInfo | undefined => SETTING_INFO[toSnake(key)];

/** Friendly name for a key inside a grouped setting. */
export const partLabel = (info: SettingInfo | undefined, key: string) =>
  info?.parts?.[toSnake(key)] ?? key.replace(/[_-]+/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
