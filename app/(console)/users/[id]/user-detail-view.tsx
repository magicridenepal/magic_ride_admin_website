"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { api, type AnyRecord } from "@/lib/api";
import { dateOnly, dateTime, integer, money, num, pick, relativeTime, str } from "@/lib/format";
import { useAdminMe } from "@/lib/hooks";
import { KYC_LABELS, rideMap, userMap } from "@/lib/mappers";
import { orderStatus, type OrderKind } from "@/lib/orders";
import { BOOKING_STATUS } from "@/lib/rentals";
import { RidePrice, RouteCell } from "@/components/entities";
import { KeyValue } from "@/components/ui/details";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { DetailSkeleton } from "@/components/ui/page-skeleton";
import { Avatar, Badge, Card, CardHeader, StatusBadge } from "@/components/ui/primitives";

const KIND: Record<OrderKind, string> = { parcel: "Parcel", food: "Food", rental: "Rental with a driver" };

function Row({ href, when, what, total, status }: { href: string; when?: string; what: ReactNode; total: ReactNode; status: ReactNode }) {
  return (
    <li>
      <Link href={href} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3 hover:bg-surface-2/60 sm:grid-cols-[6rem_minmax(0,1fr)_10rem]">
        <span className="hidden text-[13px] text-muted sm:block" title={dateTime(when)}>{relativeTime(when)}</span>
        {what}
        <span className="flex flex-col items-end gap-1 text-sm">
          {total}
          {status}
        </span>
      </Link>
    </li>
  );
}

export function UserDetailView() {
  const { id } = useParams<{ id: string }>();
  const { data: me } = useAdminMe();
  const q = useQuery({ queryKey: ["user", id], queryFn: async () => (await api.get<AnyRecord>(`users/${id}`)).data });

  if (q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );
  if (!q.data) return <DetailSkeleton label="Loading account…" />;

  const u = q.data;
  const deleted = userMap.status(u) === "deleted";
  const phone = deleted ? undefined : userMap.phone(u);
  const roles = pick<string[]>(u, "roles") ?? [];
  const kyc = str(u, "driver.kycStatus");
  const rides = pick<AnyRecord[]>(u, "recentRides") ?? [];
  const orders = pick<AnyRecord[]>(u, "recentOrders") ?? [];
  const bookings = pick<AnyRecord[]>(u, "recentBookings") ?? [];
  const canOpenDriver = kyc && (me?.role === "super_admin" || me?.role === "operations");

  return (
    <>
      <Link href="/users" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg md:hidden">
        <ArrowLeft className="size-4" /> All user accounts
      </Link>

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={userMap.name(u)} src={userMap.avatar(u)} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{userMap.name(u) ?? (deleted ? "Deleted account" : "No name given")}</h1>
              <StatusBadge status={userMap.status(u)} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {phone && <a href={`tel:${phone}`} className="tabular text-primary hover:underline">{phone}</a>}
              {userMap.email(u) && <span>{userMap.email(u)}</span>}
            </p>
          </div>
          {canOpenDriver && (
            <Link href={`/drivers/${id}`} className="rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-2">
              Documents and vehicles
            </Link>
          )}
        </div>
        {str(u, "blockedReason") && (
          <p className="mt-4 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">Blocked: {str(u, "blockedReason")}</p>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <CardHeader title="Latest rides" description={`${integer(num(u, "counts.rides"))} booked in total`} />
            {rides.length ? (
              <ul className="divide-y divide-border">
                {rides.map((r) => (
                  <Row
                    key={rideMap.id(r)}
                    href={`/rides/${rideMap.id(r)}`}
                    when={rideMap.createdAt(r)}
                    what={<RouteCell from={rideMap.pickup(r)} to={rideMap.destination(r)} compact />}
                    total={<RidePrice ride={r} />}
                    status={<StatusBadge status={rideMap.status(r)} />}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState title="No rides booked yet" />
            )}
          </Card>
          {orders.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader title="Latest orders" description={`${integer(num(u, "counts.orders"))} in total`} />
              <ul className="divide-y divide-border">
                {orders.map((o) => {
                  const kind = str(o, "kind") as OrderKind | undefined;
                  const state = orderStatus(str(o, "status") ?? "", kind);
                  return (
                  <Row
                    key={str(o, "id")}
                    href={`/orders/${str(o, "id")}`}
                    when={str(o, "createdAt")}
                    what={<span className="text-sm">{(kind && KIND[kind]) ?? "Order"}</span>}
                    total={<span className="tabular font-medium">{money(num(o, "total.amount"))}</span>}
                    status={<Badge tone={state.tone} dot>{state.label}</Badge>}
                  />
                  );
                })}
              </ul>
            </Card>
          )}
          {bookings.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader title="Latest rental bookings" description={`${integer(num(u, "counts.rentalBookings"))} in total`} />
              <ul className="divide-y divide-border">
                {bookings.map((b) => {
                  const [label, tone] = BOOKING_STATUS[str(b, "status") ?? ""] ?? [str(b, "status"), "neutral" as const];
                  return (
                    <Row
                      key={str(b, "id")}
                      href={`/rentals?booking=${str(b, "id")}`}
                      when={str(b, "createdAt")}
                      what={<span className="text-sm">{str(b, "itemName")}</span>}
                      total={<span className="tabular font-medium">{money(num(b, "total.amount"))}</span>}
                      status={<Badge tone={tone} dot>{label}</Badge>}
                    />
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader title="About this person" />
          <div className="p-5">
            <KeyValue
              columns={1}
              items={[
                ["Uses the app as", roles.includes("driver") ? (roles.includes("passenger") ? "Rider and driver" : "Driver") : "Rider"],
                ...(roles.includes("driver")
                  ? ([["Driver documents", kyc ? (KYC_LABELS[kyc] ?? kyc) : "Not started"]] as [string, ReactNode][])
                  : []),
                ["Gender", userMap.gender(u) ?? "Not given"],
                ["Date of birth", userMap.birthDate(u) ? dateOnly(userMap.birthDate(u)) : "Not given"],
                ["Rating", num(u, "ratingCount") ? `${num(u, "rating")!.toFixed(2)} from ${num(u, "ratingCount")} rides` : "No ratings yet"],
                ["Signed up", dateTime(userMap.createdAt(u))],
                ["Last logged in", str(u, "lastLoginAt") ? dateTime(str(u, "lastLoginAt")) : "Never"],
              ]}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
