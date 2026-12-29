"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { OrdersList } from "../orders/orders-view";
import { OfficesTab } from "./offices-tab";

type Tab = "parcels" | "offices";

export function ParcelsView() {
  const [tab, setTab] = useState<Tab>("parcels");
  return (
    <>
      <PageHeader title="Parcels" description="A driver collects a parcel from the customer, or the customer brings it to your office and you send it on." />
      <div className="mb-4 flex">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "parcels", label: "Parcels" },
            { value: "offices", label: "Our offices" },
          ]}
        />
      </div>
      {tab === "parcels" ? <OrdersList kind="parcel" /> : <OfficesTab />}
    </>
  );
}
