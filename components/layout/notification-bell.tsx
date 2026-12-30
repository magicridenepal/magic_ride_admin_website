"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, toPage } from "@/lib/api";
import { playChime, prepareChime } from "@/lib/chime";
import { useAdminMe } from "@/lib/hooks";
import { NOTICE_LISTS, noticeHref, noticeText, QUIET_TYPES, type StaffNotice } from "@/lib/notifications";
import { NoticeList } from "@/components/notice-list";
import { EmptyState } from "@/components/ui/feedback";
import { LogoLoader } from "@/components/ui/logo-spinner";

const EVERY = 10_000;
const SOUND_KEY = "mr-notice-sound";
/** Checked in the background too, and without the "Updating" sign. */
const POLL = { refetchInterval: EVERY, refetchIntervalInBackground: true, retry: false, meta: { quiet: true } } as const;

function useBellOn() {
  const { data: me } = useAdminMe();
  return !!me?.role && me.role !== "finance";
}

export function useLatestNotices() {
  return useQuery({
    queryKey: ["notices", "latest"],
    queryFn: async () => toPage<StaffNotice>(await api.get("notifications", { limit: 20 })).items,
    enabled: useBellOn(),
    ...POLL,
  });
}

export function useNoticeActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["notices"] });
  const read = useMutation({ mutationFn: (id: string) => api.post(`notifications/${id}/read`), onSettled: refresh });
  const readAll = useMutation({
    mutationFn: () => api.post("notifications/read-all"),
    onSettled: refresh,
    onError: (e: Error) => toast.error("Not changed", { description: e.message }),
  });
  return { markRead: (n: StaffNotice) => !n.read && read.mutate(n.id), readAll };
}

/** Pop-up, sound and a computer notification for everything that arrives while the panel is open. */
function useNoticeAlerts(items: StaffNotice[] | undefined, sound: boolean, markRead: (n: StaffNotice) => void) {
  const router = useRouter();
  const qc = useQueryClient();
  /** What was there when the page opened doesn't ring. By id, because two can be saved in the same moment. */
  const seen = useRef<{ ids: Set<string>; since: number } | null>(null);
  const latest = useRef({ sound, markRead });
  useEffect(() => {
    latest.current = { sound, markRead };
  });

  useEffect(() => {
    if (!items) return;
    if (!seen.current) {
      seen.current = { ids: new Set(items.map((n) => n.id)), since: Date.parse(items[0]?.createdAt ?? "") - 60_000 || 0 };
      return;
    }
    const { ids, since } = seen.current;
    // An old one can move into this short list when another is deleted; that is not news
    const fresh = items.filter((n) => !ids.has(n.id) && !n.read && Date.parse(n.createdAt) > since);
    items.forEach((n) => ids.add(n.id));
    if (!fresh.length) return;
    NOTICE_LISTS.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));

    const loud = fresh.filter((n) => !QUIET_TYPES.has(n.type));
    if (!loud.length) return;
    const open = (n: StaffNotice) => {
      latest.current.markRead(n);
      router.push(noticeHref(n));
    };
    const urgent = loud.filter((n) => n.type === "sos.new");
    const others = loud.filter((n) => n.type !== "sos.new");
    const single = others.length > 3 ? [] : others;
    [...single].reverse().forEach((n) =>
      toast(n.title, { description: noticeText(n), duration: 12_000, action: { label: "Open", onClick: () => open(n) } }),
    );
    if (others.length > 3) {
      toast(`${others.length} new notifications`, { duration: 12_000, action: { label: "See them", onClick: () => router.push("/notifications") } });
    }
    // An SOS stays on the screen until someone deals with it
    urgent.forEach((n) =>
      toast.error(n.title, { description: noticeText(n), duration: Infinity, action: { label: "Open", onClick: () => open(n) } }),
    );
    if (latest.current.sound) playChime(urgent.length > 0);

    if (document.hidden && "Notification" in window && Notification.permission === "granted") {
      [...urgent, ...single].forEach((n) => {
        try {
          const card = new Notification(n.title, { body: noticeText(n), tag: n.id, icon: "/apple-icon.png" });
          card.onclick = () => {
            window.focus();
            card.close();
            open(n);
          };
        } catch {
          // Phones don't allow this kind; the pop-up inside the page is enough
        }
      });
    }
  }, [items, qc, router]);
}

export function NotificationBell() {
  const on = useBellOn();
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(() => typeof window === "undefined" || localStorage.getItem(SOUND_KEY) !== "off");
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const latest = useLatestNotices();
  const count = useQuery({
    queryKey: ["notices", "count"],
    queryFn: async () => (await api.get<{ unread: number }>("notifications/count")).data.unread,
    enabled: on,
    ...POLL,
  }).data;
  const { markRead, readAll } = useNoticeActions();
  useNoticeAlerts(latest.data, sound, markRead);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      prepareChime();
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      prepareChime();
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, []);

  if (!on || (latest.isError && !latest.data)) return null; // the server doesn't have notifications yet

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    if (next) playChime();
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((o) => !o);
          setPermission("Notification" in window ? Notification.permission : null);
        }}
        className="relative flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
        aria-label={count ? `Notifications, ${count >= 100 ? "more than 99" : count} not read` : "Notifications"}
        aria-expanded={open}
      >
        <Bell className="size-[18px]" />
        {!!count && (
          <span className="absolute -right-1 -top-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-semibold leading-4 text-white">
            {count >= 100 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-14 z-30 overflow-hidden rounded-lg border border-border bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center gap-1 border-b border-border py-2 pl-4 pr-2">
            <p className="flex-1 text-sm font-semibold">Notifications</p>
            <button
              onClick={toggleSound}
              className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg"
              aria-label={sound ? "Turn sound off" : "Turn sound on"}
              title={sound ? "Sound is on" : "Sound is off"}
            >
              {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </button>
            <button
              onClick={() => readAll.mutate()}
              disabled={!count || readAll.isPending}
              className="rounded-md px-2 py-1 text-[13px] font-medium text-primary hover:bg-surface-2 disabled:text-subtle disabled:hover:bg-transparent"
            >
              Mark all as read
            </button>
          </div>
          {permission === "default" && (
            <button
              onClick={async () => setPermission(await Notification.requestPermission())}
              className="flex w-full items-center gap-2.5 border-b border-border bg-surface-2 px-4 py-2.5 text-left text-[13px] hover:text-primary"
            >
              <BellRing className="size-4 shrink-0" /> Also show them on this computer when I use another window
            </button>
          )}
          <div className="scroll-thin max-h-[min(28rem,65vh)] overflow-y-auto">
            {!latest.data ? (
              <LogoLoader label="Loading…" />
            ) : latest.data.length ? (
              <NoticeList
                items={latest.data}
                onOpen={(n) => {
                  markRead(n);
                  setOpen(false);
                }}
              />
            ) : (
              <EmptyState title="No notifications yet" description="New customers, drivers, orders and SOS alerts show up here." icon={<Bell className="size-6" strokeWidth={1.5} />} />
            )}
          </div>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-border py-2.5 text-center text-[13px] font-medium text-primary hover:bg-surface-2">
            See all
          </Link>
        </div>
      )}
    </div>
  );
}
