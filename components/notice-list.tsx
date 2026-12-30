"use client";

import { Activity, Car, FileCheck2, KeyRound, MapPinPlus, Package, Siren, TriangleAlert, UserPlus, UtensilsCrossed, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { dateTime, relativeTime } from "@/lib/format";
import { noticeHref, noticeText, type StaffNotice } from "@/lib/notifications";
import { cx } from "@/components/ui/primitives";

const ICONS: Record<string, LucideIcon> = {
  "sos.new": Siren,
  "user.new": UserPlus,
  "driver.new": Car,
  "driver.documents": FileCheck2,
  "order.parcel": Package,
  "order.food": UtensilsCrossed,
  "order.rental": KeyRound,
  "rental.new": KeyRound,
  "ride.no_driver": TriangleAlert,
  "ride.problem": TriangleAlert,
  "place.new": MapPinPlus,
};

export function NoticeList({ items, onOpen }: { items: StaffNotice[]; onOpen: (n: StaffNotice) => void }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((n) => {
        const Icon = ICONS[n.type] ?? Activity;
        const text = noticeText(n);
        return (
          <li key={n.id}>
            <Link href={noticeHref(n)} onClick={() => onOpen(n)} className="flex items-start gap-3 px-4 py-3 hover:bg-surface-2">
              <Icon className={cx("mt-0.5 size-4 shrink-0", n.type === "sos.new" ? "text-danger" : n.read ? "text-subtle" : "text-primary")} />
              <span className="min-w-0 flex-1">
                <span className={cx("block text-sm", n.read ? "text-muted" : "font-medium text-fg")}>{n.title}</span>
                {text && <span className="mt-0.5 line-clamp-2 block break-words text-[13px] text-muted">{text}</span>}
                <span className="mt-0.5 block text-xs text-subtle" title={dateTime(n.createdAt)}>{relativeTime(n.createdAt)}</span>
              </span>
              {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Not read yet" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
