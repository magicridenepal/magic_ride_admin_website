"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAdminMe } from "@/lib/hooks";

export function useRentalSummary() {
  const { data: me } = useAdminMe();
  return useQuery({
    queryKey: ["rental-summary"],
    queryFn: async () => (await api.get<{ toConfirm: number; late: number }>("rental-bookings/summary")).data,
    enabled: !!me?.role && me.role !== "finance",
    refetchInterval: 30_000,
    retry: false,
  });
}

/** Says on every page when a customer asks to rent something. */
export function RentalAlerts() {
  const router = useRouter();
  const count = useRentalSummary().data?.toConfirm;
  const prev = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (count === undefined) return;
    if (prev.current !== undefined && count > prev.current) {
      toast.warning("New rental booking", {
        description: "A customer is waiting for you to confirm it.",
        duration: 15_000,
        action: { label: "Open", onClick: () => router.push("/rentals") },
      });
    }
    prev.current = count;
  }, [count, router]);
  return null;
}
