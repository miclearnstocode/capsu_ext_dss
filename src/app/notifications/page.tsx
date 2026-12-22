"use client";

import { useEffect, useState } from "react";
import { api, type User } from "@/lib/flask-api/client";
import { LoadingSkeleton } from "../components/loading-skeleton";
import PageHeading from "../components/page-heading";
import PersonalInbox from "./personal-inbox";
import UserNotifications from "./user-notifications";

export default function NotificationsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<User>("/session")
      .then(setUser)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load your session."))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && !error && user?.role !== "Admin") return <PersonalInbox />;

  return (
    <div>
      <PageHeading title="Notifications" description="Monitor notifications sent to evaluators and other users." />
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : loading ? (
        <LoadingSkeleton variant="list" rows={4} label="Loading notifications" />
      ) : (
        <>
          <UserNotifications />
          <PersonalInbox embedded />
        </>
      )}
    </div>
  );
}
