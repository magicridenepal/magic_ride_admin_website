"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { api, logout, toPage } from "@/lib/api";
import { ROLE_LABELS, useAdminMe } from "@/lib/hooks";
import { Avatar, cx } from "@/components/ui/primitives";
import { NAV } from "./nav";

function useOpenSosCount() {
  return useQuery({
    queryKey: ["sos-open-count"],
    queryFn: async () => toPage(await api.get("sos", { status: "open", limit: 100 })).items.length,
    refetchInterval: 30_000,
    retry: false,
  });
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({
  pathname,
  role,
  sosCount,
  onNavigate,
}: {
  pathname: string | null;
  role?: string;
  sosCount?: number;
  onNavigate?: () => void;
}) {
  return (
    <>
      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.roles || !role || i.roles.includes(role));
          if (!items.length) return null;
          return (
            <div key={group.section} className="mt-5 first:mt-2">
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted">
                {group.section}
              </p>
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
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                          active ? "bg-sidebar-active text-white" : "hover:bg-sidebar-active/60 hover:text-white",
                        )}
                      >
                        <Icon
                          className={cx(
                            "size-4",
                            active ? "text-[#a59bff]" : "text-sidebar-muted group-hover:text-sidebar-fg",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/sos" && !!sosCount && (
                          <span className="pulse-danger rounded-full bg-[#e5394b] px-1.5 py-px text-[10px] font-semibold text-white">
                            {sosCount >= 100 ? "99+" : sosCount}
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

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-fg">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <BrandLogo size={34} />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Magic Ride</p>
          <p className="text-[11px] text-sidebar-muted">Admin console</p>
        </div>
      </div>

      <Suspense fallback={<NavList pathname={null} role={me?.role} sosCount={sosCount} onNavigate={onNavigate} />}>
        <ActiveNavList role={me?.role} sosCount={sosCount} onNavigate={onNavigate} />
      </Suspense>

      <div className="border-t border-white/5 p-3">
        <Link
          href="/account"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-sidebar-active/60"
        >
          <Avatar name={me?.fullName ?? me?.email} size={30} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[13px] font-medium text-white">{me?.fullName ?? me?.email ?? "…"}</p>
            <p className="truncate text-[11px] text-sidebar-muted">
              {me?.role ? ROLE_LABELS[me.role] ?? me.role : "Staff"}
            </p>
          </div>
          {me?.totpEnabled && <ShieldCheck className="size-4 text-[#3ccf91]" aria-label="2FA enabled" />}
        </Link>
      </div>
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
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-surface-2"
      >
        <Avatar name={me?.fullName ?? me?.email} size={28} />
        <span className="hidden text-sm font-medium sm:inline">{me?.fullName ?? me?.email ?? ""}</span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-xl border border-border bg-surface shadow-pop">
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-sm font-medium">{me?.fullName ?? "Signed in"}</p>
            <p className="truncate text-xs text-muted">{me?.email}</p>
          </div>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-surface-2"
          >
            <ShieldCheck className="size-4 text-muted" /> Account & security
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

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-pop">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-md p-1 text-sidebar-fg hover:bg-sidebar-active"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6">
          <button
            className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="hidden items-center gap-2 text-xs text-muted lg:flex">
            <span className="size-2 rounded-full bg-success" /> Production API
          </div>
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
