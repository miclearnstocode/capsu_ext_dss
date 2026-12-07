import { submissionAttachmentUrl } from "@/lib/flask-api/client";
import { isExternalAttachment } from "./table-labels";

export type SubmissionFiles = {
  attachments?: { id: number; name: string }[];
  drive_view_url?: string | null;
};

export type SubmissionRecord = SubmissionFiles & Record<string, string | number | boolean | null | SubmissionFiles["attachments"]>;

export function hasSubmissionAttachments(row: SubmissionFiles) {
  return Boolean(row.attachments?.length || row.drive_view_url);
}

export function submissionAttachmentItems(table: string, submissionId: number, row: SubmissionFiles) {
  const items = (row.attachments ?? []).map(({ id, name }) => ({
    key: String(id),
    name,
    href: submissionAttachmentUrl(table, submissionId, id),
    external: false,
  }));
  if (row.drive_view_url) {
    const external = isExternalAttachment(row.drive_view_url);
    items.push({
      key: "legacy",
      name: "Open saved attachment",
      href: external ? row.drive_view_url : submissionAttachmentUrl(table, submissionId),
      external,
    });
  }
  return items.map((item, index) => ({ ...item, number: index + 1 }));
}

export default function SubmissionAttachmentLinks({ table, submissionId, row }: {
  table: string;
  submissionId: number;
  row: SubmissionFiles;
}) {
  const items = submissionAttachmentItems(table, submissionId, row);
  if (!items.length) return null;

  return (
    <ol className="grid min-w-28 max-w-xs gap-1 text-sm font-medium [overflow-wrap:anywhere]">
      {items.map(({ key, number, name, href, external }) => (
        <li key={key} className="flex gap-2">
          <span className="shrink-0 tabular-nums text-slate-600">{number}.</span>
          <a href={href} target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined} className="min-w-0 text-blue-700 underline underline-offset-2">
            {name}
          </a>
        </li>
      ))}
    </ol>
  );
}
