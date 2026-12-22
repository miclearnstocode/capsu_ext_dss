"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useState, useCallback } from "react";
import { api, notificationMessage, type NotificationList } from "@/lib/flask-api/client";
import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import PageHeading from "../components/page-heading";
import { SUBMISSION_TABLE_LABELS } from "../submissions/table-labels";

type MappedNotification = {
  id: string;
  message: string;
  submitter_name: string | null;
  created_at: string;
  read_by_user: string;
};

export default function PersonalInbox({ embedded = false }: { embedded?: boolean }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState<MappedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const { items, unread } = await api<NotificationList>("/notifications");
      setNotifications(items.map((item) => ({
        id: String(item.id),
        message: notificationMessage({
          ...item,
          form: SUBMISSION_TABLE_LABELS.find(({ name }) => name === item.form)?.label ?? item.form,
        }),
        submitter_name: item.submitter_name,
        created_at: new Date(item.created_at).toLocaleString("en-US"),
        read_by_user: item.read_by_user,
      })));
      setUnreadCount(unread);
      if (unread) {
        await api<void>("/notifications", { method: "PATCH" });
        setNotifications((current) => current.map((item) => ({ ...item, read_by_user: "read" })));
        setUnreadCount(0);
      }
    } catch {
      setError("Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div>
      {embedded ? (
        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-lg font-semibold">Your notifications</h2>
          <span className="workspace-chip">{unreadCount} unread</span>
        </div>
      ) : (
        <PageHeading
          title="Notifications"
          description="Track updates to your submissions."
          action={<span className="workspace-chip">{unreadCount} unread</span>}
        />
      )}
      {error ? <p className="workspace-error" role="alert">{error}</p> : loading ? (
        <LoadingSkeleton variant="list" rows={4} label="Loading notifications" />
      ) : notifications.length === 0 ? (
        <p className="workspace-panel workspace-status">No notifications yet.</p>
      ) : (
        <ul className="grid max-w-4xl gap-3">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <Link href="/verify" className={`workspace-panel flex items-center gap-3 p-4 transition-colors hover:border-blue-300 ${notification.read_by_user === "unread" ? "ring-1 ring-blue-200" : ""}`}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-700">
                  <Bell aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-pre-wrap break-words text-sm font-semibold">{notification.message}</span>
                  {notification.submitter_name && (
                    <span className="mt-1 block break-words text-sm text-slate-700">Submitted by <span className="font-semibold">{notification.submitter_name}</span></span>
                  )}
                  <span className="mt-1 block text-xs text-[#38516e]">{notification.created_at}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#38516e]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
