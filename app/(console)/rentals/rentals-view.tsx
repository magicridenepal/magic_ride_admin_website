"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { useRentalSummary } from "@/components/layout/rental-alerts";
import { OrdersList } from "../orders/orders-view";
import { BookingsTab } from "./bookings-tab";
import { ItemsTab } from "./items-tab";
import { TypesTab } from "./types-tab";

type Tab = "bookings" | "driver" | "items" | "types";

export function RentalsView() {
  const [tab, setTab] = useState<Tab>("bookings");
  const summary = useRentalSummary().data;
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
      {tab === "bookings" && <BookingsTab late={summary?.late ?? 0} />}
      {tab === "driver" && <OrdersList kind="rental" />}
      {tab === "items" && <ItemsTab onAddType={() => setTab("types")} />}
      {tab === "types" && <TypesTab />}
    </>
  );
}
