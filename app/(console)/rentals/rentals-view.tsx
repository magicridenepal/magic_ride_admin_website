"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import type { RentalBooking } from "@/lib/rentals";
import { ErrorState, PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { useRentalSummary } from "@/components/layout/rental-alerts";
import { OrdersList } from "../orders/orders-view";
import { BookingModal, BookingsTab } from "./bookings-tab";
import { ItemsTab } from "./items-tab";
import { TypesTab } from "./types-tab";

type Tab = "bookings" | "driver" | "items" | "types";

export function RentalsView() {
  const [tab, setTab] = useState<Tab>("bookings");
  const summary = useRentalSummary().data;
  // A notification opens this page on one booking
  const router = useRouter();
  const bookingId = useSearchParams().get("booking");
  const linked = useQuery({
    queryKey: ["rental-booking", bookingId],
    queryFn: async () => (await api.get<RentalBooking>(`rental-bookings/${bookingId}`)).data,
    enabled: !!bookingId,
    staleTime: 0,
    gcTime: 0,
  });
  return (
    <>
      <PageHeader title="Rentals" description="What customers rent: your own things like cycles, cars or rooms, and vehicles that come with a driver." />
      <div className="mb-4 flex">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "bookings", label: "Bookings", count: summary?.toConfirm || undefined },
            { value: "driver", label: "With a driver" },
            { value: "items", label: "Things to rent" },
            { value: "types", label: "Types" },
          ]}
        />
      </div>
      {bookingId && linked.error && <ErrorState error={linked.error} onRetry={() => linked.refetch()} />}
      {tab === "bookings" && <BookingsTab late={summary?.late ?? 0} />}
      {tab === "driver" && <OrdersList kind="rental" />}
      {tab === "items" && <ItemsTab onAddType={() => setTab("types")} />}
      {tab === "types" && <TypesTab />}
      {bookingId && linked.data && (
        <BookingModal key={bookingId} booking={linked.data} onClose={() => router.replace("/rentals", { scroll: false })} />
      )}
    </>
  );
}
