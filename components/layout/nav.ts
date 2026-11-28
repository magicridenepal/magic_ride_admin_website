import {
  Activity,
  BarChart3,
  Car,
  FileClock,
  LayoutDashboard,
  Map,
  MapPinned,
  MapPinPlus,
  Plug,
  Settings,
  Siren,
  Tags,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Roles that see the item. Undefined = everyone. The API remains the source of truth. */
  roles?: string[];
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/live", label: "Live map", icon: MapPinned },
      { href: "/sos", label: "SOS alerts", icon: Siren },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/rides", label: "Rides", icon: Activity },
      { href: "/drivers", label: "Drivers & KYC", icon: Car },
      { href: "/users", label: "Users", icon: Users },
    ],
  },
  {
    section: "Business",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "finance", "operations"] },
      { href: "/pricing", label: "Pricing", icon: Tags, roles: ["super_admin", "finance", "operations"] },
      { href: "/zones", label: "Service zones", icon: Map, roles: ["super_admin", "operations"] },
      { href: "/places", label: "Missing places", icon: MapPinPlus, roles: ["super_admin", "operations", "support"] },
    ],
  },
  {
    section: "System",
    items: [
      { href: "/settings", label: "Settings", icon: Settings, roles: ["super_admin"] },
      { href: "/usage", label: "API usage", icon: Plug, roles: ["super_admin", "finance"] },
      { href: "/audit-logs", label: "Audit logs", icon: FileClock, roles: ["super_admin"] },
      { href: "/staff", label: "Staff", icon: UserCog, roles: ["super_admin"] },
    ],
  },
];

