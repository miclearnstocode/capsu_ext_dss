export type User = {
  id: number;
  email: string;
  role: "Admin" | "Staff";
  campus_id: number | null;
};

export type Profile = Omit<User, "email"> & {
  username: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  campus: string | null;
  position: string | null;
};

export type Campus = { id: number; campus: string };

export type FormRecord = {
  id: number;
  campus_id: number;
  form: string;
  status: string;
  created_at: string;
};

export type Activity = Record<string, string | number | null> & {
  id: number;
  support_file_path: string | null;
};

export type Notification = {
  id: number;
  form: string;
  campus: string;
  status: string;
  reason: string | null;
  read_by_user: "read" | "unread";
  created_at: string;
};

export type NotificationList = { items: Notification[]; unread: number };

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    ...options,
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || "The backend request failed.");
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export function attachmentUrl(path: string) {
  return "/api/backend/attachments/" + path.split("/").map(encodeURIComponent).join("/");
}

export function submissionAttachmentUrl(table: string, submissionId: number) {
  return `/api/backend/submission-attachments/${encodeURIComponent(table)}/${submissionId}`;
}

export function notificationMessage(item: Notification) {
  if (item.status === "Approved") {
    return `Your submission for ${item.form} Form has been approved.${item.reason ? ` Review note: ${item.reason}` : ""}`;
  }
  if (item.status === "Rejected") {
    return `Your submission for ${item.form} Form was rejected.${item.reason ? ` Reason: ${item.reason}` : ""}`;
  }
  return `A new ${item.form} submission is pending for review.`;
}
