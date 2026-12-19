"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { submissionAttachmentUrl } from "@/lib/flask-api/client";
import { isExternalAttachment } from "./table-labels";

export type SubmissionFiles = {
  attachments?: { id: number; name: string; document_type?: string | null; drive_view_url?: string | null }[];
  drive_view_url?: string | null;
};

export type SubmissionRecord = SubmissionFiles & Record<string, string | number | boolean | null | SubmissionFiles["attachments"]>;

export type AttachmentItem = {
  key: string;
  name: string;
  href: string;
  external: boolean;
  drivePreview: string | null;
  driveView: string | null;
  number: number;
  documentType: string | null;
  previewKind: "pdf" | "image" | null;
};

export function hasSubmissionAttachments(row: SubmissionFiles) {
  return Boolean(row.attachments?.length || row.drive_view_url);
}

export function drivePreviewUrl(viewUrl?: string | null) {
  if (!viewUrl) return null;

  try {
    const url = new URL(viewUrl);
    if (url.origin !== "https://drive.google.com" || url.username || url.password) return null;
    const id = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/(?:view|preview))?\/?$/)?.[1]
      ?? (["/open", "/uc"].includes(url.pathname) ? url.searchParams.get("id") : null);
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) return null;

    const preview = new URL("/file/d/" + id + "/preview", url.origin);
    const resourceKey = url.searchParams.get("resourcekey");
    if (resourceKey) preview.searchParams.set("resourcekey", resourceKey);
    return preview.toString();
  } catch {
    return null;
  }
}

function attachmentPreviewKind(name: string): AttachmentItem["previewKind"] {
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "pdf") return "pdf";
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp"].includes(extension ?? "")) return "image";
  return null;
}

export function submissionAttachmentItems(table: string, submissionId: number, row: SubmissionFiles): AttachmentItem[] {
  const items = (row.attachments ?? []).map(({ id, name, document_type, drive_view_url }) => ({
    key: String(id),
    name,
    documentType: document_type ?? null,
    previewKind: attachmentPreviewKind(name),
    href: submissionAttachmentUrl(table, submissionId, id),
    external: false,
    drivePreview: drivePreviewUrl(drive_view_url),
    driveView: drivePreviewUrl(drive_view_url) ? drive_view_url ?? null : null,
  }));
  if (row.drive_view_url) {
    const external = isExternalAttachment(row.drive_view_url);
    items.push({
      key: "legacy",
      name: "Open saved attachment",
      documentType: null,
      previewKind: attachmentPreviewKind(""),
      href: external ? row.drive_view_url : submissionAttachmentUrl(table, submissionId),
      external,
      drivePreview: drivePreviewUrl(row.drive_view_url),
      driveView: null,
    });
  }
  return items.map((item, index) => ({ ...item, number: index + 1 }));
}

export function AttachmentEmbed({ item, className }: { item: AttachmentItem; className: string }) {
  if (item.external) {
    if (item.drivePreview) {
      return <iframe src={item.drivePreview} title={item.name} referrerPolicy="no-referrer" className={className} />;
    }
    return <p className="p-4 text-sm text-slate-600">Use Open original to view this attachment.</p>;
  }
  if (item.previewKind === "pdf") {
    return <embed src={item.href + "?inline=1"} type="application/pdf" title={item.name} className={className} />;
  }
  if (item.previewKind === "image") {
    return (
      <div className={`relative ${className}`}>
        <Image src={item.href + "?inline=1"} alt={item.name} fill unoptimized className="object-contain p-4" />
      </div>
    );
  }
  return <p className="p-4 text-sm text-slate-600">Preview is unavailable for this file type. Use Download to open the attachment.</p>;
}

export function AttachmentPreviewButton({ item }: { item: AttachmentItem }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog"
        className="min-w-0 cursor-pointer text-left font-medium text-blue-700 underline underline-offset-2 [overflow-wrap:anywhere]"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}>
        {item.documentType ? `${item.documentType} — ` : ""}{item.name}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} onClose={() => {
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }}
        className="workspace-content fixed inset-0 m-auto h-[86dvh] w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-2xl bg-white text-slate-950 shadow-xl backdrop:bg-slate-950/55">
        <div className="flex h-full min-h-0 flex-col">
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
            <h2 id={titleId} className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">
              {item.number}. {item.documentType ? `${item.documentType} — ` : ""}{item.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {item.driveView && (
                <a href={item.driveView} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">Open in Drive</a>
              )}
              <a href={item.href} target={item.external ? "_blank" : undefined}
                rel={item.external ? "noreferrer" : undefined} className="btn btn-sm btn-outline">
                {item.external ? "Open original" : "Download"}
              </a>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => dialog.current?.close()} autoFocus>Close</button>
            </div>
          </header>
          {open && <AttachmentEmbed item={item} className="min-h-0 w-full flex-1 border-0 bg-slate-100" />}
        </div>
      </dialog>
    </>
  );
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
      {items.map((item) => (
        <li key={item.key} className="flex gap-2">
          <span className="shrink-0 tabular-nums text-slate-600">{item.number}.</span>
          <AttachmentPreviewButton item={item} />
        </li>
      ))}
    </ol>
  );
}
