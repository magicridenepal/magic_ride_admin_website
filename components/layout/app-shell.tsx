"use client";

import { useIsFetching, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, LogOut, Menu, RefreshCw, ShieldCheck, WifiOff, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { api, logout, toPage } from "@/lib/api";
import { ROLE_LABELS, useAdminMe } from "@/lib/hooks";
import { Avatar, cx } from "@/components/ui/primitives";
import { getOrderCounts, type OrderCounts } from "@/lib/orders";
import { LogoSpinner } from "@/components/ui/logo-spinner";
import { CommandSearch } from "./command-search";
import { NAV } from "./nav";
import { NotificationBell, useLatestNotices } from "./notification-bell";
import { RentalAlerts } from "./rental-alerts";

function useOpenSosCount() {
  return useQuery({
    queryKey: ["sos-open-count"],
    queryFn: async () => toPage(await api.get("sos", { status: "open", limit: 100 })).items.length,
    refetchInterval: 30_000,
    retry: false,
  });
}

/**
 * Alerts staff on any page when a new SOS arrives: a toast with a "View" action and the
 * open count in the browser tab title, so a backgrounded tab still shows it.
 */
function useSosAlerts(count: number | undefined, popUp: boolean) {
  const router = useRouter();
  const prev = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (count === undefined) return;
    if (popUp && prev.current !== undefined && count > prev.current) {
      const added = count - prev.current;
      toast.error(added === 1 ? "New SOS alert" : `${added} new SOS alerts`, {
        description: "A rider or driver has asked for help. Please check now.",
        duration: 15_000,
        action: { label: "Open", onClick: () => router.push("/sos") },
      });
    }
    prev.current = count;
  }, [count, popUp, router]);
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\) /, "");
    document.title = count ? `(${count >= 100 ? "99+" : count}) ${base}` : base;
  });
}

/** Food orders wait only 15 minutes for staff, so count them on every page and say when one arrives. */
function useOrderCounts() {
  const { data: me } = useAdminMe();
  return useQuery({
    queryKey: ["orders-to-confirm"],
    queryFn: getOrderCounts,
    enabled: !!me?.role && me.role !== "finance",
    refetchInterval: 30_000,
    retry: false,
  });
}

function useOrderAlerts(count: number | undefined, popUp: boolean) {
  const router = useRouter();
  const prev = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (count === undefined) return;
    if (popUp && prev.current !== undefined && count > prev.current) {
      toast.warning("New food order", {
        description: "Call the restaurant and confirm it within 15 minutes.",
        duration: 15_000,
        action: { label: "Open", onClick: () => router.push("/restaurants") },
      });
    }
    prev.current = count;
  }, [count, popUp, router]);
}

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/** Not the small checks the bell makes every few seconds. */
const VISIBLE = { predicate: (q: Query) => !q.meta?.quiet };

/** Logo spinner while anything refreshes in the background, a refresh-all button, and an offline warning. */
function SyncStatus() {
  const qc = useQueryClient();
  const fetching = useIsFetching(VISIBLE);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  if (!online) {
    return (
      <span className="flex items-center gap-1.5 rounded-md bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
        <WifiOff className="size-3.5" /> No internet
      </span>
    );
  }
  return (
    <button
      onClick={() => qc.invalidateQueries()}
      disabled={fetching > 0}
      title="Load the latest data on this page"
      className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:cursor-default"
    >
      {fetching > 0 ? (
        <>
          <LogoSpinner size={20} className="text-primary" label="Updating" />
          <span className="hidden sm:inline">Updating…</span>
        </>
      ) : (
        <>
          <RefreshCw className="size-3.5" />
          <span className="hidden sm:inline">Refresh</span>
        </>
      )}
    </button>
  );
}

/** Way back to the list from a detail page. List pages already show their own title. */
function Breadcrumb() {
  const pathname = usePathname() ?? "";
  const all = NAV.flatMap((g) => g.items.map((i) => ({ ...i, section: g.section })));
  const hit = all.filter((i) => isActive(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
  if (!hit || pathname === hit.href) return null;
  return (
    <Link
      href={hit.href}
      className="mr-1 hidden shrink-0 items-center gap-1.5 text-sm font-medium text-muted hover:text-fg md:flex"
    >
      <ArrowLeft className="size-4" /> {hit.back ?? `All ${hit.label.toLowerCase()}`}
    </Link>
  );
}

/** Thin animated bar under the header while data loads. */
function TopProgress() {
  const fetching = useIsFetching(VISIBLE);
  return (
    <div
      className={cx(
        "pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden transition-opacity",
        fetching ? "opacity-100" : "opacity-0",
      )}
    >
      <div className="top-progress h-full w-1/3 rounded-full bg-primary" />
    </div>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({
  pathname,
  role,
  sosCount,
  orderCounts,
  onNavigate,
}: {
  pathname: string | null;
  role?: string;
  sosCount?: number;
  orderCounts?: OrderCounts;
  onNavigate?: () => void;
}) {
  return (
    <>
      <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 pb-4">
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.roles || !role || i.roles.includes(role));
          if (!items.length) return null;
          return (
            <div key={group.section} className="mt-5">
              <p className="mb-1 px-2.5 text-xs font-medium text-sidebar-muted">{group.section}</p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname !== null && isActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        className={cx(
                          "group relative flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-sm transition-colors",
                          active
                            ? "bg-sidebar-active font-medium text-fg before:absolute before:inset-y-1.5 before:-left-2.5 before:w-[3px] before:rounded-r before:bg-primary"
                            : "hover:bg-sidebar-active/60 hover:text-fg",
                        )}
                      >
                        <Icon
                          className={cx(
                            "size-4",
                            active ? "text-primary" : "text-sidebar-muted group-hover:text-sidebar-fg",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/sos" && !!sosCount && (
                          <span className="rounded bg-danger px-1.5 text-xs font-semibold leading-5 text-white" title="Open SOS alerts">
                            {sosCount >= 100 ? "99+" : sosCount}
                          </span>
                        )}
                        {item.href === "/restaurants" && !!orderCounts?.toConfirm && (
                          <span className="rounded bg-danger px-1.5 text-xs font-semibold leading-5 text-white" title="Food orders to confirm">
                            {orderCounts.toConfirm >= 100 ? "99+" : orderCounts.toConfirm}
                          </span>
                        )}
                        {item.href === "/parcels" && !!orderCounts?.parcelsToSend && (
                          <span className="rounded bg-danger px-1.5 text-xs font-semibold leading-5 text-white" title="Parcels in your office to send">
                            {orderCounts.parcelsToSend >= 100 ? "99+" : orderCounts.parcelsToSend}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </>
  );
}

/** Reads the pathname (dynamic on param routes), so it renders inside a Suspense boundary. */
function ActiveNavList(props: Omit<Parameters<typeof NavList>[0], "pathname">) {
  const pathname = usePathname();
  return <NavList {...props} pathname={pathname} />;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { data: me } = useAdminMe();
  const { data: sosCount } = useOpenSosCount();
  const { data: orderCounts } = useOrderCounts();

  return (
    <div className="flex h-full flex-col border-r border-border bg-sidebar text-sidebar-fg">
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <BrandLogo size={30} />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-fg">Magic Ride</p>
          <p className="text-xs text-sidebar-muted">Staff panel</p>
        </div>
      </div>

      <Suspense fallback={<NavList pathname={null} role={me?.role} sosCount={sosCount} orderCounts={orderCounts} onNavigate={onNavigate} />}>
        <ActiveNavList role={me?.role} sosCount={sosCount} orderCounts={orderCounts} onNavigate={onNavigate} />
      </Suspense>
    </div>
  );
}

function UserMenu() {
  const { data: me } = useAdminMe();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-2"
        aria-label="Account menu"
      >
        <Avatar name={me?.fullName ?? me?.email} size={28} />
        <span className="hidden text-sm font-medium sm:inline">{me?.fullName ?? me?.email ?? ""}</span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-lg border border-border bg-surface shadow-pop">
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-sm font-medium">{me?.fullName ?? "Signed in"}</p>
            <p className="truncate text-xs text-muted">{me?.email}</p>
            {me?.role && <p className="mt-1 text-xs text-muted">{ROLE_LABELS[me.role] ?? me.role}</p>}
          </div>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-surface-2"
          >
            <ShieldCheck className="size-4 text-muted" /> My account and sign-in
          </Link>
          <button
            onClick={() => logout()}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-danger hover:bg-danger-soft"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: sosCount } = useOpenSosCount(); // same query as the sidebar badge (shared cache)
  // The bell says all of this. Only if it can't be reached do the counters speak up, so no SOS is ever missed.
  const bellDown = useLatestNotices().isError;
  useSosAlerts(sosCount, bellDown);
  useOrderAlerts(useOrderCounts().data?.toConfirm, bellDown);

  return (
    <div className="flex min-h-screen">
      {bellDown && <RentalAlerts />}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-pop">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 z-10 rounded-md p-1 text-sidebar-fg hover:bg-sidebar-active"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
          <button
            className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <Suspense fallback={null}>
            <Breadcrumb />
          </Suspense>
          <div className="flex min-w-0 flex-1">
            <CommandSearch />
          </div>
          <div className="flex items-center gap-1">
            <SyncStatus />
            <NotificationBell />
            <UserMenu />
          </div>
          <TopProgress />
        </header>
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
