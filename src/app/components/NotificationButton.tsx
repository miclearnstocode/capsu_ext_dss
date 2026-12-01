"use client";

import { useCallback, useEffect, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, notificationMessage, type NotificationList, type User } from "@/lib/flask-api/client";

export default function NotificationButton({ user }: { user: User | null }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<
    { id: string; message: string; created_at: ReactNode; status: string }[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      if (!user) return;
      const { items, unread } = await api<NotificationList>("/notifications?limit=5");
      setNotifications(items.map((item) => ({
        id: String(item.id),
        message: notificationMessage(item),
        created_at: new Date(item.created_at).toLocaleString("en-US"),
        status: item.status,
      })));
      setUnreadCount(unread);
    } catch (error) {
      alert("Failed to fetch notifications.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="dropdown dropdown-bottom dropdown-end">
        <div
          tabIndex={0}
          role="button"
          className="relative btn w-10 h-10 items-center justify-center rounded-full p-0 bg-base-200"
        >
          <img src="/notifications-read.png" alt="Notification" className="w-6 h-6" />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[10px]">
              {unreadCount}
            </span>
          )}
        </div>
        <ul
          tabIndex={0}
          className="dropdown-content menu bg-base-100 rounded-box shadow-md w-80 overflow-y-auto overflow-x-hidden z-10 p-2"
        >
          {loading ? (
            <li>
              <span>Loading...</span>
            </li>
          ) : notifications.length > 0 ? (
            <>
              {notifications.map((n) => (
                <li key={n.id} className="py-1">
                  <a
                    className="hover:bg-base-200 p-2 rounded-md transition"
                    onClick={() => router.push("/verify")}
                  >
                    <p className="text-sm font-medium break-words">{n.message}</p>
                    <p className="text-xs italic text-gray-500">Time: {n.created_at}</p>
                  </a>
                </li>
              ))}
              <li className="mt-2">
                <a
                  onClick={() => router.push("/notifications")}
                  className="block text-center text-sm text-blue-600 hover:underline"
                >
                  See more notifications
                </a>
              </li>
            </>
          ) : (
            <li>
              <span>No notifications available</span>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
