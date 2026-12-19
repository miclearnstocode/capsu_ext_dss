"use client";

import { CircleCheck, CloudUpload, FileImage, FileSpreadsheet, FileText, Paperclip, Upload, X } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { AttachmentPreviewButton, type AttachmentItem } from "./submission-attachments";

export type PendingAttachment = { file: File; documentType?: string };

type Props = {
  heading: string;
  description: string;
  accept?: string;
  canUpload: boolean;
  pending: PendingAttachment[];
  saved: AttachmentItem[];
  replacements: Record<string, PendingAttachment>;
  documentTypes: string[];
  disabled: boolean;
  error: string;
  onFilesSelected: (files: File[]) => void;
  onRemovePending: (index: number) => void;
  onDocumentTypeChange: (index: number, documentType: string) => void;
  onReplace: (key: string, file: File) => void;
  onUndoReplacement: (key: string) => void;
  onReplacementDocumentTypeChange: (key: string, documentType: string) => void;
};

function FileTypeIcon({ name }: { name: string }) {
  const extension = name.split(".").pop()?.toLowerCase();
  const iconClassName = "size-5";
  if (extension === "pdf") {
    return <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600"><FileText className={iconClassName} aria-hidden="true" /></span>;
  }
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "tiff", "tif"].includes(extension ?? "")) {
    return <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><FileImage className={iconClassName} aria-hidden="true" /></span>;
  }
  if (["xls", "xlsx", "csv"].includes(extension ?? "")) {
    return <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700"><FileSpreadsheet className={iconClassName} aria-hidden="true" /></span>;
  }
  return <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600"><FileText className={iconClassName} aria-hidden="true" /></span>;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SubmissionAttachmentUploader({
  heading,
  description,
  accept,
  canUpload,
  pending,
  saved,
  replacements,
  documentTypes,
  disabled,
  error,
  onFilesSelected,
  onRemovePending,
  onDocumentTypeChange,
  onReplace,
  onUndoReplacement,
  onReplacementDocumentTypeChange,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const attachmentCount = pending.length + saved.length;

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (!disabled && event.dataTransfer.files.length) {
      onFilesSelected(Array.from(event.dataTransfer.files));
    }
  }

  return (
    <section className="workspace-panel min-w-0 space-y-4 p-4 sm:col-span-2 sm:p-5">
      <header className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800">
          <Paperclip aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-950">{heading}</h3>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      </header>

      {canUpload && (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 ${
            dragging ? "border-blue-600 bg-blue-100" : "border-blue-300 bg-blue-50/60 hover:border-blue-500 hover:bg-blue-50"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            multiple
            accept={accept}
            disabled={disabled}
            className="sr-only"
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              if (files.length) onFilesSelected(files);
            }}
          />
          <CloudUpload aria-hidden="true" className="size-10 text-blue-800" />
          <span className="text-sm font-semibold text-slate-900">Drag and drop files here or click to browse</span>
          <span className="text-sm text-slate-600">You can attach multiple files at once</span>
        </label>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FileText aria-hidden="true" className="size-5 text-blue-700" />
            Attached Files ({attachmentCount})
          </h4>
          {canUpload && (
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-900">
              Max 20 MB combined per save
            </span>
          )}
        </div>

        {attachmentCount ? (
          <ul className="space-y-2">
            {pending.map(({ file, documentType }, index) => (
              <li key={`pending-${index}`} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <FileTypeIcon name={file.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500">{formatFileSize(file.size)} · {file.name.split(".").pop()?.toUpperCase() ?? "FILE"}</p>
                </div>
                {documentTypes.length > 0 && (
                  <label className="flex items-center gap-2">
                    <span className="sr-only">Document type for {file.name}</span>
                    <select
                      required
                      aria-label={`Document type for ${file.name}`}
                      value={documentType ?? ""}
                      disabled={disabled}
                      onChange={(event) => onDocumentTypeChange(index, event.target.value)}
                      className="select select-bordered select-sm max-w-56"
                    >
                      <option value="">Choose document type</option>
                      {documentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </label>
                )}
                <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                  <CloudUpload aria-hidden="true" className="size-4" />
                  Ready to upload
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Remove ${file.name}`}
                  onClick={() => onRemovePending(index)}
                  className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </li>
            ))}

            {saved.map((item) => {
              const replacement = replacements[item.key];
              const replaceId = `${inputId}-replace-${item.key}`;
              return (
                <li key={item.key} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <FileTypeIcon name={item.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      <AttachmentPreviewButton item={item} />
                    </div>
                    {replacement && (
                      <p className="mt-1 truncate text-xs text-slate-600">Replacement on save: {replacement.file.name}</p>
                    )}
                    {documentTypes.length > 0 && replacement && (
                      <label className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium text-slate-700">Replacement type</span>
                        <select
                          required
                          aria-label={`Document type for replacement ${item.name}`}
                          value={replacement.documentType ?? ""}
                          disabled={disabled}
                          onChange={(event) => onReplacementDocumentTypeChange(item.key, event.target.value)}
                          className="select select-bordered select-xs"
                        >
                          <option value="">Choose document type</option>
                          {documentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CircleCheck aria-hidden="true" className="size-4" />
                    Uploaded
                  </span>
                  {replacement && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onUndoReplacement(item.key)}
                      className="btn btn-xs btn-ghost"
                    >
                      Undo
                    </button>
                  )}
                  {canUpload && (
                    <label
                      htmlFor={replaceId}
                      className="btn btn-xs btn-outline cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700"
                    >
                      Replace
                      <input
                        id={replaceId}
                        type="file"
                        className="sr-only"
                        accept={accept}
                        disabled={disabled}
                        aria-label={`Replace ${item.name}`}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          event.currentTarget.value = "";
                          if (file) onReplace(item.key, file);
                        }}
                      />
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-sm text-slate-600">
            No files attached yet.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-red-600 text-xs font-bold text-white" aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      )}

      {canUpload && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="btn btn-primary gap-2"
        >
          <Upload aria-hidden="true" className="size-4" />
          Add Files
        </button>
      )}
    </section>
  );
}
