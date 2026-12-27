"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { useRentalSummary } from "@/components/layout/rental-alerts";
import { BookingsTab } from "./bookings-tab";
import { ItemsTab } from "./items-tab";
import { TypesTab } from "./types-tab";

type Tab = "bookings" | "items" | "types";

export function RentalsView() {
  const [tab, setTab] = useState<Tab>("bookings");
  const summary = useRentalSummary().data;
  return (
    <>
      <PageHeader title="Things to rent" description="Cycles, bikes, cars, rooms or anything else customers can rent without a driver." />
      <div className="mb-4 flex">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "bookings", label: "Bookings", count: summary?.toConfirm || undefined },
            { value: "items", label: "What you rent out" },
            { value: "types", label: "Types" },
          ]}
        />
      </div>
      {tab === "bookings" && <BookingsTab late={summary?.late ?? 0} />}
      {tab === "items" && <ItemsTab onAddType={() => setTab("types")} />}
      {tab === "types" && <TypesTab />}
    </>
  );
}
