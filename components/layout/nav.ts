import {
  Activity,
  BarChart3,
  Car,
  FileClock,
  KeyRound,
  LayoutDashboard,
  Map,
  MapPinned,
  MapPinPlus,
  Package,
  Plug,
  Settings,
  Siren,
  Store,
  Tags,
  UserCog,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles that see the item. Undefined = everyone. The API remains the source of truth. */
  roles?: string[];
  /** Words for the link back from a detail page, when the label doesn't fit. */
  back?: string;
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Today",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/live", label: "Live map", icon: MapPinned },
      { href: "/sos", label: "SOS alerts", icon: Siren },
    ],
  },
  {
    section: "Daily work",
    items: [
      { href: "/rides", label: "Rides", icon: Activity },
      { href: "/drivers", label: "Drivers", icon: Car },
      { href: "/users", label: "User accounts", icon: Users },
      { href: "/places", label: "Missing places", icon: MapPinPlus, roles: ["super_admin", "operations", "support"] },
    ],
  },
  {
    section: "Parcel, rental and food",
    items: [
      { href: "/parcels", label: "Parcels", icon: Package, roles: ["super_admin", "operations", "support"] },
      { href: "/rentals", label: "Rentals", icon: KeyRound, roles: ["super_admin", "operations", "support"] },
      { href: "/restaurants", label: "Food", icon: UtensilsCrossed, roles: ["super_admin", "operations", "support"], back: "All restaurants" },
      { href: "/services", label: "Prices and opening", icon: Store, roles: ["super_admin", "finance", "operations"] },
    ],
  },
  {
    section: "Money and areas",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "finance", "operations"] },
      { href: "/pricing", label: "Ride prices", icon: Tags, roles: ["super_admin", "finance", "operations"] },
      { href: "/zones", label: "Areas", icon: Map, roles: ["super_admin", "operations"] },
    ],
  },
  {
    section: "Admin",
    items: [
      { href: "/staff", label: "Staff accounts", icon: UserCog, roles: ["super_admin"] },
      { href: "/settings", label: "App settings", icon: Settings, roles: ["super_admin"] },
      { href: "/usage", label: "Service costs", icon: Plug, roles: ["super_admin"] },
      { href: "/audit-logs", label: "Activity log", icon: FileClock, roles: ["super_admin"] },
    ],
  },
];

