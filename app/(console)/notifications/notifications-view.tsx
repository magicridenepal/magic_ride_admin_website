"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { useCursorList } from "@/lib/hooks";
import type { StaffNotice } from "@/lib/notifications";
import { useLatestNotices, useNoticeActions } from "@/components/layout/notification-bell";
import { NoticeList } from "@/components/notice-list";
import { CursorPager } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/details";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/feedback";
import { LogoLoader } from "@/components/ui/logo-spinner";
import { Button, Card } from "@/components/ui/primitives";

export function NotificationsView() {
  const [show, setShow] = useState<"all" | "unread">("all");
  const list = useCursorList<StaffNotice>("notifications", { unread: show === "unread" || undefined }, { limit: 30 });
  const { markRead, readAll } = useNoticeActions();

  // The bell checks every few seconds; follow it when something is new or has been read
  const { refetch } = list;
  const latest = useLatestNotices().data;
  const change = latest?.map((n) => `${n.id}${n.read}`).join();
  useEffect(() => {
    if (change) void refetch();
  }, [change, refetch]);

  const items = list.data?.items ?? [];
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Everything new from the last 90 days. Click one to open it."
        actions={
          <>
            <Tabs value={show} onChange={setShow} options={[{ value: "all", label: "All" }, { value: "unread", label: "Not read" }]} />
            <Button loading={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</Button>
          </>
        }
      />
      <Card className="max-w-3xl overflow-hidden">
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isLoading ? (
          <LogoLoader label="Loading…" />
        ) : items.length ? (
          <NoticeList items={items} onOpen={markRead} />
        ) : (
          <EmptyState title={show === "unread" ? "You have read everything" : "No notifications yet"} icon={<Bell className="size-6" strokeWidth={1.5} />} />
        )}
        <CursorPager page={list.page} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} count={items.length} loading={list.isFetching} />
      </Card>
    </>
  );
}
