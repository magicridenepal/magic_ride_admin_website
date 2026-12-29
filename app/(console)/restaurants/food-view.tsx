"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/details";
import { OrdersList } from "../orders/orders-view";
import { RestaurantsList } from "./restaurants-view";

type Tab = "orders" | "restaurants";

export function FoodView() {
  const [tab, setTab] = useState<Tab>("orders");
  return (
    <>
      <PageHeader title="Food" description="Food orders, and the restaurants customers can order from." />
      <div className="mb-4 flex">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "orders", label: "Orders" },
            { value: "restaurants", label: "Restaurants" },
          ]}
        />
      </div>
      {tab === "orders" ? <OrdersList kind="food" /> : <RestaurantsList />}
    </>
  );
}
