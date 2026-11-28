"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Car, CornerDownLeft, Route, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, toPage, type AnyRecord } from "@/lib/api";
import { useAdminMe, useDebounced } from "@/lib/hooks";
import { driverMap, userMap } from "@/lib/mappers";
import { PersonCell } from "@/components/entities";
import { cx, StatusBadge } from "@/components/ui/primitives";
import { LogoSpinner } from "@/components/ui/logo-spinner";
import { NAV } from "./nav";

interface Item {
  key: string;
  group: string;
  href: string;
  node: ReactNode;
}

/** Looks like a phone number (digits, optional +, spaces or dashes). */
const isPhoneLike = (s: string) => /^\+?[\d\s-]{6,}$/.test(s);

/**
 * Global search (Ctrl/⌘ K or "/"): jump to any page, find a driver or user, or open
 * a phone number's rides. Uses the existing list endpoints (drivers?q, users?q).
 */
export function CommandSearch() {
  const router = useRouter();
  const { data: me } = useAdminMe();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const q = useDebounced(text.trim(), 250);
  const searching = q.length >= 2;

  // Keyboard shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const drivers = useQuery({
    queryKey: ["search", "drivers", q],
    queryFn: async () => toPage(await api.get("drivers", { q, limit: 5 })).items,
    enabled: open && searching,
    retry: false,
  });
  const users = useQuery({
    queryKey: ["search", "users", q],
    queryFn: async () => toPage(await api.get("users", { q, limit: 5 })).items,
    enabled: open && searching,
    retry: false,
  });

  const items: Item[] = useMemo(() => {
    const role = me?.role;
    const lower = q.toLowerCase();
    const pages = NAV.flatMap((g) => g.items)
      .filter((i) => !i.roles || !role || i.roles.includes(role))
      .filter((i) => !lower || i.label.toLowerCase().includes(lower))
      .slice(0, searching ? 4 : 20)
      .map<Item>((i) => {
        const Icon = i.icon;
        return {
          key: `page:${i.href}`,
          group: "Pages",
          href: i.href,
          node: (
            <span className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-md bg-surface-2 text-muted">
                <Icon className="size-4" />
              </span>
              {i.label}
            </span>
          ),
        };
      });
    if (!searching) return pages;

    const out: Item[] = [];
    if (isPhoneLike(q)) {
      out.push({
        key: "rides-by-phone",
        group: "Rides",
        href: `/rides?phone=${encodeURIComponent(q.replace(/[\s-]/g, ""))}`,
        node: (
          <span className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md bg-info-soft text-info">
              <Route className="size-4" />
            </span>
            Rides for <span className="font-medium">{q}</span>
          </span>
        ),
      });
    }
    for (const d of (drivers.data ?? []) as AnyRecord[]) {
      const id = driverMap.id(d);
      if (!id) continue;
      out.push({
        key: `driver:${id}`,
        group: "Drivers",
        href: `/drivers/${id}`,
        node: (
          <span className="flex w-full items-center justify-between gap-3">
            <PersonCell name={driverMap.name(d)} sub={driverMap.phone(d)} avatar={driverMap.avatar(d)} size={28} />
            <StatusBadge status={driverMap.kycStatus(d)} />
          </span>
        ),
      });
    }
    for (const u of (users.data ?? []) as AnyRecord[]) {
      const id = userMap.id(u);
      if (!id) continue;
      const handle = userMap.phone(u) ?? userMap.email(u) ?? q;
      out.push({
        key: `user:${id}`,
        group: "Users",
        href: `/users?q=${encodeURIComponent(handle)}`,
        node: (
          <span className="flex w-full items-center justify-between gap-3">
            <PersonCell name={userMap.name(u)} sub={handle} avatar={userMap.avatar(u)} size={28} />
            <span className="text-xs capitalize text-muted">{userMap.role(u) ?? ""}</span>
          </span>
        ),
      });
    }
    return [...out, ...pages];
  }, [q, searching, drivers.data, users.data, me?.role]);

  // Keep the highlighted row valid as results change (render-phase adjustment)
  const [itemsKey, setItemsKey] = useState("");
  const key = items.map((i) => i.key).join(",");
  if (key !== itemsKey) {
    setItemsKey(key);
    setActive(0);
  }

  const close = () => {
    setOpen(false);
    setText("");
  };
  const go = (item?: Item) => {
    if (!item) return;
    close();
    router.push(item.href);
  };

  const loading = searching && (drivers.isFetching || users.isFetching);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm text-subtle shadow-card transition-colors hover:border-border-strong hover:text-muted"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search drivers, users, phone…</span>
        <kbd className="hidden rounded border border-border bg-surface-2 px-1.5 py-px font-sans text-[10px] font-medium sm:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        onClose={close}
        onClick={(e) => e.target === dialogRef.current && close()}
        className="mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-border bg-surface p-0 text-fg shadow-pop backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
      >
        {open && (
          <div className="flex max-h-[70vh] flex-col">
            <div className="flex items-center gap-3 border-b border-border px-4">
              {loading ? <LogoSpinner size={20} className="text-primary" label="Searching" /> : <Search className="size-5 text-subtle" />}
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(items.length - 1, a + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    go(items[active]);
                  }
                }}
                placeholder="Name, phone, plate or page…"
                aria-label="Search"
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
              />
              <kbd className="rounded border border-border bg-surface-2 px-1.5 py-px text-[10px] text-muted">Esc</kbd>
            </div>

            <ul className="scroll-thin flex-1 overflow-y-auto p-2" role="listbox">
              {items.map((item, i) => {
                const header = i === 0 || items[i - 1].group !== item.group ? item.group : null;
                return (
                  <li key={item.key} role="option" aria-selected={i === active}>
                    {header && (
                      <p className="px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle first:pt-1">
                        {header}
                      </p>
                    )}
                    <button
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                      className={cx(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm",
                        i === active ? "bg-primary-soft text-fg" : "hover:bg-surface-2",
                      )}
                    >
                      <span className="min-w-0 flex-1">{item.node}</span>
                      {i === active && <ArrowRight className="size-4 shrink-0 text-primary" />}
                    </button>
                  </li>
                );
              })}
              {searching && !loading && items.length === 0 && (
                <li className="px-3 py-10 text-center text-sm text-muted">
                  No matches for “{q}”. Try a phone number, name or plate.
                </li>
              )}
            </ul>

            <div className="flex items-center gap-4 border-t border-border bg-surface-2/50 px-4 py-2 text-[11px] text-muted">
              <span className="flex items-center gap-1">
                <CornerDownLeft className="size-3" /> open
              </span>
              <span>↑ ↓ move</span>
              <span className="ml-auto flex items-center gap-3">
                <span className="flex items-center gap-1"><Car className="size-3" /> drivers</span>
                <span className="flex items-center gap-1"><Users className="size-3" /> users</span>
                <span className="flex items-center gap-1"><Route className="size-3" /> rides by phone</span>
              </span>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
