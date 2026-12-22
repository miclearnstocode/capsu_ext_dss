export type User = {
  id: number;
  email: string;
  role: "Staff" | "Admin" | "Evaluator" | "Extension Chair" | "Implementer";
  campus_id: number | null;
  google_connected?: number;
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
  submission_id: number;
  form: string;
  campus: string;
  submitter_name: string | null;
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

export function submissionAttachmentUrl(table: string, submissionId: number, attachmentId?: number) {
  const url = `/api/backend/submission-attachments/${encodeURIComponent(table)}/${submissionId}`;
  return attachmentId === undefined ? url : `${url}/${attachmentId}`;
}

export function notificationMessage(item: Notification) {
  const submission = `${item.form} submission #${item.submission_id}`;
  if (item.status === "Accepted" || item.status === "Approved") {
    return `Your ${submission} was accepted.${item.reason ? `\nEvaluator message: ${item.reason}` : ""}`;
  }
  if (item.status === "Hold") {
    return `Your ${submission} was put on hold.${item.reason ? `\nReason: ${item.reason}` : ""}`;
  }
  if (item.status === "Rejected") {
    return `Your ${submission} was rejected.${item.reason ? `\nReason: ${item.reason}` : ""}`;
  }
  return `${submission} is pending review.`;
}
