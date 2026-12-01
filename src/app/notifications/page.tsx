"use client";

import { useEffect, useState, useCallback } from "react";
import { api, notificationMessage, type NotificationList } from "@/lib/flask-api/client";
import Link from "next/link";

type MappedNotification = {
  id: string;
  message: string;
  created_at: string;
  read_by_user: string;
};

export default function NotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<MappedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const { items, unread } = await api<NotificationList>("/notifications");
      setNotifications(items.map((item) => ({
        id: String(item.id),
        message: notificationMessage(item),
        created_at: new Date(item.created_at).toLocaleString("en-US"),
        read_by_user: item.read_by_user,
      })));
      setUnreadCount(unread);
      if (unread) await api<void>("/notifications", { method: "PATCH" });
    } catch {
      alert("Error loading notifications!");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div className="flex flex-col p-4 max-w-xl mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <span className="badge badge-primary">{unreadCount} unread</span>
      </div>
      {loading ? (
        <div>Loading...</div>
      ) : notifications.length === 0 ? (
        <div>No notifications available</div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <Link
                href="/verify"
                className={`block p-3 rounded border cursor-pointer transition ${
                  notification.read_by_user === "unread"
                    ? "bg-blue-50 border-blue-300 font-semibold hover:bg-blue-100"
                    : "bg-white border-gray-200 hover:bg-gray-100"
                }`}
              >
                <div className="text-base">{notification.message}</div>
                <div className="text-xs italic text-gray-500">
                  Time: {notification.created_at}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
