"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { Button } from "@/components/ui/primitives";
import { OrdersList } from "../orders/orders-view";
import { NewParcel } from "./new-parcel";
import { OfficesTab } from "./offices-tab";

type Tab = "parcels" | "offices";

export function ParcelsView() {
  const [tab, setTab] = useState<Tab>("parcels");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader
        title="Parcels"
        description="A driver collects a parcel from the customer, or the customer brings it to your office and you send it on."
        actions={<Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>New parcel</Button>}
      />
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
      {adding && (
        <NewParcel
          onClose={() => setAdding(false)}
          onNeedOffice={() => {
            setAdding(false);
            setTab("offices");
          }}
        />
      )}
    </>
  );
}
