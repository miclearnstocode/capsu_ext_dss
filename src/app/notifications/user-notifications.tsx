"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useState } from "react";
import { api, type User } from "@/lib/flask-api/client";
import { SUBMISSION_TABLE_LABELS } from "../submissions/table-labels";

type UserNotice = {
  id: number;
  recipient_email: string;
  recipient_name: string | null;
  recipient_role: User["role"];
  submission_type: string;
  submission_id: number;
  status: string;
  reason: string | null;
  read_by_user: "read" | "unread";
  created_at: string;
};
type UserNotices = { items: UserNotice[]; next_before: number | null };

function formName(form: string) {
  return SUBMISSION_TABLE_LABELS.find(({ name }) => name === form)?.label ?? form;
}

export default function UserNotifications() {
  const [read, setRead] = useState("");
  const [notices, setNotices] = useState<UserNotices | null>(null);
  const [noticeLoading, setNoticeLoading] = useState(true);
  const [noticeError, setNoticeError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setNoticeLoading(true);
    setNoticeError("");
    api<UserNotices>(`/admin-management/notifications?read=${read}`, { signal: controller.signal })
      .then(setNotices)
      .catch((cause: Error) => { if (!controller.signal.aborted) setNoticeError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setNoticeLoading(false); });
    return () => controller.abort();
  }, [read, refresh]);

  async function loadOlder() {
    if (!notices?.next_before) return;
    setNoticeLoading(true);
    setNoticeError("");
    try {
      const next = await api<UserNotices>(`/admin-management/notifications?read=${read}&before=${notices.next_before}`);
      setNotices({ items: [...notices.items, ...next.items], next_before: next.next_before });
    } catch (cause) {
      setNoticeError(cause instanceof Error ? cause.message : "Unable to load older notifications.");
    } finally {
      setNoticeLoading(false);
    }
  }

  return (
    <section className="workspace-panel mb-8 space-y-4 p-5">
        <button type="button" className="btn btn-outline btn-sm" disabled={noticeLoading} onClick={() => setRefresh((value) => value + 1)}>Refresh notifications</button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">User notifications</h2>
          <label className="flex items-center gap-2 text-sm font-medium">
            Read status
            <select value={read} disabled={noticeLoading} onChange={(event) => { setNotices(null); setRead(event.target.value); }} className="select select-bordered w-auto">
              <option value="">All notifications</option><option value="unread">Unread</option><option value="read">Read</option>
            </select>
          </label>
        </div>
        {noticeError && <p className="workspace-error" role="alert">{noticeError}</p>}
        {noticeLoading && !notices && <LoadingSkeleton variant="table" rows={4} label="Loading user notifications" />}
        {notices && (notices.items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Recipient</th><th>Role</th><th>Form</th><th>Submission ID</th><th>Status</th><th>Read status</th><th>Sent</th><th>Review note</th></tr></thead>
              <tbody>
                {notices.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.recipient_name && <span className="block font-semibold">{item.recipient_name}</span>}
                      <span className="break-all">{item.recipient_email}</span>
                    </td>
                    <td className="whitespace-nowrap">{item.recipient_role}</td><td>{formName(item.submission_type)}</td><td>{item.submission_id}</td>
                    <td>{item.status}</td><td>{item.read_by_user === "read" ? "Read" : "Unread"}</td>
                    <td className="whitespace-nowrap"><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></td>
                    <td className="max-w-xs whitespace-pre-wrap break-words">{item.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-slate-600">No matching user notifications.</p>)}
        {notices?.next_before && <button type="button" className="btn btn-outline btn-sm" disabled={noticeLoading} onClick={loadOlder}>{noticeLoading ? "Loading…" : "Load older notifications"}</button>}
    </section>
  );
}
