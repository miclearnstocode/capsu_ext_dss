"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { Check, ChevronDown, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import PageHeading from "../components/page-heading";
import { api, type User } from "@/lib/flask-api/client";
import { friendlyLabel, SUBMISSION_TABLE_LABELS } from "./table-labels";
import SubmissionAttachmentLinks, { AttachmentPreviewButton, hasSubmissionAttachments, submissionAttachmentItems, type SubmissionRecord } from "./submission-attachments";
import SubmissionTextCell from "./submission-text-cell";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "./quarter-select";

type Field = {
  name: string;
  kind: "text" | "textarea" | "date" | "integer" | "decimal" | "checkbox" | "select" | "file";
  required: boolean;
  nullable: boolean;
  max_length?: number;
  choices?: string[];
  default?: string | number | boolean;
  precision?: number;
  scale?: number;
};

type SubmissionTable = { name: string; fields: Field[] };
type Submission = SubmissionRecord;

const EMPTY_VALUE = "";
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

function submissionFields(table: string, fields: Field[]) {
  const hasProgramStatus = table === "extension_programs" || table === "extension_projects";
  return fields
    .filter(({ name }) => name !== "drive_id" && name !== "drive_view_url")
    .map((field): Field => {
      if (table === "adopters_engaged" && field.name === "is_profitable_enterprise") {
        return { ...field, kind: "text", max_length: 255, default: "" };
      }
      return hasProgramStatus && field.name === "status" && field.kind !== "select"
        ? { ...field, kind: "select", choices: ["New", "Ongoing", "Completed"] }
        : field;
    });
}

function initialValues(fields: Field[]) {
  return Object.fromEntries(fields.map((field) => [
    field.name,
    field.default === undefined ? EMPTY_VALUE : field.default,
  ]));
}

function tableLabel(name: string) {
  return SUBMISSION_TABLE_LABELS.find((table) => table.name === name)?.label ?? name;
}

function submissionFieldLabel(table: string, field: string) {
  const adopterLabels: Record<string, string> = {
    adopter_name: "Name of Adopter",
    training_name: "Name of Training",
    training_date: "Date",
    is_profitable_enterprise: "Profitable Enterprise",
    net_income: "Net Income",
  };
  return table === "adopters_engaged" ? adopterLabels[field] ?? friendlyLabel(field) : friendlyLabel(field);
}

export default function SubmissionTableWorkspace({ table, reportingPeriod }: {
  table: string;
  reportingPeriod?: { quarters: SubmissionQuarter[]; quarter: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitMessageId = useId();
  const [definition, setDefinition] = useState<SubmissionTable | null>(null);
  const [rows, setRows] = useState<Submission[]>([]);
  const [standaloneQuarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [standaloneQuarterFilter, setQuarterFilter] = useState("");
  const quarters = reportingPeriod?.quarters ?? standaloneQuarters;
  const quarterFilter = reportingPeriod?.quarter ?? standaloneQuarterFilter;
  const [user, setUser] = useState<User | null>(null);
  const [values, setValues] = useState<Record<string, string | number | boolean>>({});
  const [attachments, setAttachments] = useState<File[]>([]);
  const [replacements, setReplacements] = useState<Record<string, File>>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [endDateEdit, setEndDateEdit] = useState<{ id: number; value: string } | null>(null);
  const [endDateError, setEndDateError] = useState("");
  const needsQuarter = reportingPeriod ? reportingPeriod.quarter === "" && editingId === null : !values.quarter_id;
  const submitBlocked = quarters.length === 0 && (!reportingPeriod || editingId === null)
    ? "No reporting quarters are configured. Ask an administrator to add one before submitting."
    : needsQuarter
      ? reportingPeriod
        ? "Close this form and select a reporting quarter on the Submission Forms page to enable Create submission."
        : "Select a reporting quarter in this form before saving."
      : "";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [showRequired, setShowRequired] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const [tables, currentUser, submissions, quarterOptions] = await Promise.all([
      api<SubmissionTable[]>("/submission-tables"),
      api<User>("/session"),
      api<Submission[]>(`/submissions/${encodeURIComponent(table)}`),
      reportingPeriod ? null : api<SubmissionQuarter[]>("/submission-quarters"),
    ]);
    const selected = tables.find((candidate) => candidate.name === table);
    if (!selected) throw new Error("Unknown submission table.");
    setDefinition(selected);
    setValues(initialValues(submissionFields(selected.name, selected.fields)));
    setUser(currentUser);
    setRows(submissions);
    if (quarterOptions) setQuarters(quarterOptions);
  }, [table, reportingPeriod]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    refresh()
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load submissions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh]);

  const fields = useMemo(() => definition ? submissionFields(definition.name, definition.fields) : [], [definition]);
  const missingFields = fields.filter(({ name, required }) =>
    required && name !== "quarter_id" && !String(values[name] ?? "").trim()
  );
  const incompleteNewSubmission = editingId === null && missingFields.length > 0;
  const showMissingFields = incompleteNewSubmission || (showRequired && missingFields.length > 0);
  const submitDescription = [
    showMissingFields && `${submitMessageId}-required`,
    (submitBlocked || saveError) && submitMessageId,
  ].filter(Boolean).join(" ") || undefined;
  const visibleRows = quarterFilter ? rows.filter((row) => String(row.quarter_id) === quarterFilter) : rows;
  const columns = Object.keys(rows[0] ?? {}).filter((column) => !["drive_id", "drive_view_url", "attachments"].includes(column));
  const editingSubmission = rows.find((row) => Number(row.submission_id) === editingId);
  const statusChoices = fields.find(({ name }) => name === "status")?.choices;
  const savedStatus = editingSubmission?.status;
  const unchangedLegacyStatus = typeof savedStatus === "string" && savedStatus !== "" &&
    values.status === savedStatus && statusChoices && !statusChoices.includes(savedStatus);
  const savedAttachments = editingSubmission && editingId !== null
    ? submissionAttachmentItems(table, editingId, editingSubmission)
    : [];

  function setField(name: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function stageUploads(files: File[], changed: Record<string, File>) {
    const pending = [...files, ...Object.values(changed)];
    if (pending.some((file) => !/\.pdf$/i.test(file.name))) {
      setError("Choose PDF files only.");
      return;
    }
    if (pending.reduce((sum, file) => sum + file.size, 0) > MAX_ATTACHMENT_BYTES) {
      setError("Selected PDFs must be 20 MB or smaller in total.");
      return;
    }
    setAttachments(files);
    setReplacements(changed);
    setError("");
  }

  function beginEdit(row: Submission) {
    setShowRequired(false);
    setSaveError("");
    setEndDateEdit(null);
    setEndDateError("");
    const next = initialValues(fields);
    for (const field of fields) {
      const value = row[field.name];
      next[field.name] = value === null || value === undefined || Array.isArray(value) ? EMPTY_VALUE : value;
    }
    setEditingId(Number(row.submission_id));
    setValues(next);
    setAttachments([]);
    setReplacements({});
    setNotice("");
    setError("");
    if (reportingPeriod) {
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function cancelEdit() {
    setShowRequired(false);
    setSaveError("");
    setEditingId(null);
    setValues(initialValues(fields));
    setAttachments([]);
    setReplacements({});
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || saving || submitBlocked) return;
    const form = event.currentTarget;
    setSaveError("");
    setNotice("");
    if (missingFields.length) {
      setShowRequired(true);
      const first = form.elements.namedItem(missingFields[0].name);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    if (!form.reportValidity()) return;

    setSaving(true);
    setError("");
    try {
      const path = `/submissions/${encodeURIComponent(table)}${editingId === null ? "" : `/${editingId}`}`;
      const body = new FormData();
      for (const [name, value] of Object.entries(values)) {
        if (name === "attachment" || (name === "status" && unchangedLegacyStatus) || (name === "quarter_id" && editingId !== null && value === EMPTY_VALUE)) continue;
        const text = String(value);
        body.append(name, name === "authors"
          ? text.split("\n").map((author) => author.trim()).filter(Boolean).join("\n")
          : text);
      }
      if (reportingPeriod && editingId === null) body.set("quarter_id", reportingPeriod.quarter);
      for (const file of attachments) body.append("attachment", file);
      for (const [id, file] of Object.entries(replacements)) body.append(`replace_attachment_${id}`, file);
      await api(path, {
        method: editingId === null ? "POST" : "PATCH",
        body,
      });
      if (!reportingPeriod) setQuarterFilter((current) => current ? String(values.quarter_id) : current);
      form.reset();
      setShowRequired(false);
      setValues(initialValues(fields));
      setEditingId(null);
      setAttachments([]);
      setReplacements({});
      setNotice(editingId === null ? "Submission created." : "Submission updated.");
      try {
        await refresh();
      } catch {
        setSaveError("Submission saved. Refresh the page to update the list.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to save submission.";
      setSaveError(`Submission was not saved. ${message}`);
    } finally {
      setSaving(false);
    }
  }

  async function updateEndDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endDateEdit || saving) return;
    const { id, value } = endDateEdit;
    const date = value || null;
    setSaving(true);
    setEndDateError("");
    setNotice("");
    try {
      await api(`/submissions/${encodeURIComponent(table)}/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date_ended: date }),
      });
      setRows((current) => current.map((row) =>
        Number(row.submission_id) === id ? { ...row, date_ended: date } : row
      ));
      setEndDateEdit(null);
      setNotice("End date updated.");
    } catch (cause) {
      setEndDateError(cause instanceof Error ? cause.message : "Unable to update the end date.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(submissionId: number) {
    if (!window.confirm(`Delete Pending submission ${submissionId}?`)) return;
    setError("");
    setNotice("");
    try {
      await api(`/submissions/${encodeURIComponent(table)}/${submissionId}`, { method: "DELETE" });
      await refresh();
      setNotice("Submission deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete submission.");
    }
  }

  return (
    <div>
      {!reportingPeriod && (
        <>
          <div className="mb-3">
            <Link href="/submissions" className="text-sm font-semibold text-blue-800 underline-offset-4 hover:underline">
              All submission tables
            </Link>
          </div>
          <PageHeading
            title={tableLabel(table)}
            description="Create a submission and review its status in the list below."
          />
        </>
      )}
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : null}
      {notice ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

      {loading ? <LoadingSkeleton variant="form" rows={6} label="Loading submission form" /> : (
        <>
          {user?.role === "Staff" && definition ? (
            <form ref={formRef} onSubmit={submit} noValidate className="workspace-panel mb-6 space-y-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold">{editingId === null ? "New submission" : `Edit submission ${editingId}`}</h2>
              {reportingPeriod && !needsQuarter && (
                <p className="text-sm text-slate-600">
                  Reporting quarter: {quarterLabel(quarters, Number(editingId === null ? reportingPeriod.quarter : values.quarter_id))}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {(() => {
                  const renderField = (field: Field) => {
                  if (reportingPeriod && field.name === "quarter_id") return null;
                  const value = values[field.name] ?? EMPTY_VALUE;
                  if (field.kind === "file") {
                    return (
                      <div key={field.name} className="space-y-2 sm:col-span-2">
                        <label className="block text-sm font-medium text-slate-800">
                          <span className="mb-1.5 block">Add supporting PDFs</span>
                          <input
                            name="attachment"
                            type="file"
                            multiple
                            accept=".pdf,application/pdf"
                            disabled={saving}
                            onChange={(event) => {
                              const selected = Array.from(event.currentTarget.files ?? []);
                              event.currentTarget.value = "";
                              if (selected.length) stageUploads([...attachments, ...selected], replacements);
                            }}
                            className="file-input file-input-bordered w-full"
                          />
                        </label>
                        <p className="text-xs text-slate-500">PDF only. You can add more than one file, up to 20 MB in total per save.</p>
                        {attachments.length > 0 && (
                          <ul className="grid gap-1 text-sm">
                            {attachments.map((file, index) => (
                              <li key={index} className="flex flex-wrap items-center gap-2">
                                <span className="[overflow-wrap:anywhere]">{file.name}</span>
                                <button type="button" disabled={saving} aria-label={`Remove ${file.name}`}
                                  className="text-blue-700 underline"
                                  onClick={() => setAttachments((current) => current.filter((_, i) => i !== index))}>
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {savedAttachments.length > 0 && (
                          <fieldset className="space-y-2">
                            <legend className="text-sm font-medium text-slate-800">Saved attachments</legend>
                            <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50">
                              {savedAttachments.map((item) => {
                                const { key, number, name } = item;
                                return (
                                  <li key={key} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                                    <div className="min-w-0 [overflow-wrap:anywhere]">
                                      <span className="mr-2 font-semibold tabular-nums text-slate-700">{number}.</span>
                                      <AttachmentPreviewButton item={item} />
                                      {replacements[key] && (
                                        <p className="mt-1 text-slate-700">Replacement on save: {replacements[key].name}</p>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {replacements[key] && (
                                        <button type="button" className="btn btn-xs btn-ghost" disabled={saving}
                                          onClick={() => {
                                            const next = { ...replacements };
                                            delete next[key];
                                            stageUploads(attachments, next);
                                          }}>
                                          Undo
                                        </button>
                                      )}
                                      <label className="btn btn-xs btn-outline cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700">
                                        Replace PDF {number}
                                        <input type="file" className="sr-only" accept=".pdf,application/pdf" disabled={saving}
                                          aria-label={`Replace PDF ${number}: ${name}`}
                                          onChange={(event) => {
                                            const file = event.currentTarget.files?.[0];
                                            event.currentTarget.value = "";
                                            if (file) stageUploads(attachments, { ...replacements, [key]: file });
                                          }}
                                        />
                                      </label>
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                            <p className="text-xs text-slate-500">Saving a replacement sends the previous file to Drive Trash if it was uploaded here.</p>
                          </fieldset>
                        )}
                      </div>
                    );
                  }
                  const label = submissionFieldLabel(table, field.name);
                  const missing = showRequired && missingFields.some(({ name }) => name === field.name);
                  const fieldErrorId = `${submitMessageId}-${field.name}`;
                  const fieldErrorProps = {
                    "aria-invalid": missing || undefined,
                    "aria-describedby": missing ? fieldErrorId : undefined,
                  };
                  if (field.name === "authors") {
                    const authors = String(value).split(/\r?\n/);
                    return (
                      <fieldset key={field.name} className="min-w-0 space-y-2 sm:col-span-2">
                        <legend className="mb-1.5 text-sm font-medium text-slate-800">
                          {label}{field.required ? <span aria-hidden="true"> *</span> : null}
                        </legend>
                        {authors.map((author, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Author ${index + 1}`}
                              name={index === 0 ? field.name : undefined}
                              {...(index === 0 ? fieldErrorProps : {})}
                              value={author}
                              required={field.required && index === 0 && !authors.slice(1).some((name) => name.trim())}
                              onChange={(event) => {
                                const next = [...authors];
                                next[index] = event.target.value;
                                setField(field.name, next.join("\n"));
                              }}
                              className="input input-bordered min-w-0 flex-1 aria-invalid:ring-1 aria-invalid:ring-red-600"
                            />
                            {authors.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                aria-label={`Remove author ${index + 1}`}
                                onClick={() => setField(field.name, authors.filter((_, position) => position !== index).join("\n"))}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                        {missing && <p id={fieldErrorId} className="text-sm text-red-700">Enter at least one author.</p>}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setField(field.name, [...authors, ""].join("\n"))}
                        >
                          Add author
                        </button>
                      </fieldset>
                    );
                  }
                  if (field.kind === "checkbox") {
                    return (
                      <label key={field.name} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          name={field.name}
                          checked={value === true || value === 1 || value === "1"}
                          onChange={(event) => setField(field.name, event.target.checked)}
                          className="peer sr-only"
                        />
                        <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded border-2 border-blue-600 bg-white text-transparent peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-700">
                          <Check size={14} strokeWidth={3} />
                        </span>
                        {label}
                      </label>
                    );
                  }
                  return (
                    <label key={field.name} className={field.kind === "textarea" || (table === "adopters_engaged" && field.name === "adopter_name") ? "sm:col-span-2" : ""}>
                      <span className="mb-1.5 block text-sm font-medium text-slate-800">
                        {label}{field.required ? <span aria-hidden="true"> *</span> : null}
                        {table === "extension_programs" && field.name === "date_ended" && (
                          <span className="ml-1 font-normal text-slate-600">(optional)</span>
                        )}
                      </span>
                      {field.kind === "textarea" ? (
                        <textarea
                          name={field.name}
                          {...fieldErrorProps}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="textarea textarea-bordered min-h-24 w-full aria-invalid:ring-1 aria-invalid:ring-red-600"
                        />
                      ) : field.name === "quarter_id" ? (
                        <QuarterSelect
                          quarters={quarters}
                          required
                          value={String(value)}
                          onChange={(quarter) => setField(field.name, quarter)}
                        />
                      ) : field.kind === "select" ? (
                        <div className="relative">
                          <select
                            name={field.name}
                            {...fieldErrorProps}
                            value={String(value)}
                            required={field.required}
                            onChange={(event) => setField(field.name, event.target.value)}
                            className={field.name === "status"
                              ? "select select-bordered w-full appearance-none bg-none pr-10 aria-invalid:ring-1 aria-invalid:ring-red-600"
                              : "select select-bordered w-full aria-invalid:ring-1 aria-invalid:ring-red-600"}
                          >
                            <option value="">{field.name === "status" ? "Select status" : "Select…"}</option>
                            {field.name === "status" && unchangedLegacyStatus && (
                              <option value={String(value)} disabled>{String(value)} (saved status)</option>
                            )}
                            {(field.choices ?? []).map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                          </select>
                          {field.name === "status" && (
                            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
                          )}
                        </div>
                      ) : (
                        <input
                          name={field.name}
                          {...fieldErrorProps}
                          type={field.kind === "integer" || field.kind === "decimal" ? "number" : field.kind}
                          step={field.kind === "integer" ? "1" : field.kind === "decimal" ? "any" : undefined}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="input input-bordered w-full aria-invalid:ring-1 aria-invalid:ring-red-600"
                        />
                      )}
                      {missing && <p id={fieldErrorId} className="mt-1 text-sm text-red-700">{label} is required.</p>}
                    </label>
                  );
                  };
                  return fields.map((field) => {
                    if (table !== "adopters_engaged" || field.name !== "training_name") {
                      return field.name === "training_date" && table === "adopters_engaged" ? null : renderField(field);
                    }
                    const trainingDate = fields.find(({ name }) => name === "training_date");
                    return (
                      <fieldset key="training-attended" className="min-w-0 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:col-span-2 sm:p-5">
                        <legend className="px-1 text-sm font-semibold text-blue-900">Training Attended</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {renderField(field)}
                          {trainingDate && renderField(trainingDate)}
                        </div>
                      </fieldset>
                    );
                  });
                })()}
              </div>
              {showMissingFields && (
                <div id={`${submitMessageId}-required`} role={showRequired ? "alert" : "status"}
                  className={showRequired ? "workspace-error" : "rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700"}>
                  <p className="font-semibold">Complete the required fields before saving.</p>
                  <ul className="mt-1 list-disc pl-5">
                    {missingFields.map(({ name }) => <li key={name}>{submissionFieldLabel(table, name)}</li>)}
                  </ul>
                </div>
              )}
              {(submitBlocked || saveError) && (
                <p id={submitMessageId} role={saveError ? "alert" : "status"} className="workspace-error text-sm">
                  {submitBlocked || saveError}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn btn-primary" disabled={saving || Boolean(submitBlocked) || incompleteNewSubmission}
                  aria-describedby={submitDescription}>
                  {saving ? "Saving…" : editingId === null ? "Create submission" : "Save changes"}
                </button>
                {editingId !== null ? (
                  <button type="button" className="btn btn-ghost" onClick={cancelEdit} disabled={saving}>
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}

          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <ClipboardList aria-hidden="true" size={20} strokeWidth={1.8} />
                </span>
                <h2 className="text-lg font-semibold tracking-tight text-slate-950">Submissions</h2>
              </div>
              {!reportingPeriod && (
                <label className="grid gap-1 text-sm font-medium">
                  Filter by quarter
                  <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} />
                </label>
              )}
              <span className="workspace-chip">{visibleRows.length} {visibleRows.length === 1 ? "submission" : "submissions"}</span>
            </header>
            {visibleRows.length === 0 ? (
              <p className="border-t border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
                {quarterFilter ? "No submissions for this quarter." : "No submissions in this table yet."}
              </p>
            ) : (
              <div className="overflow-x-auto border-t border-slate-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700" role="region" aria-label="Submission records" tabIndex={0}>
                <table className="w-full text-left text-sm text-slate-700 [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:px-4 [&_th]:py-3">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    {table === "adopters_engaged" && columns.indexOf("training_date") === columns.indexOf("training_name") + 1 ? (
                      <>
                        <tr>
                          {columns.map((column) => column === "training_name" ? (
                            <th key={column} scope="colgroup" colSpan={2} className="whitespace-nowrap bg-blue-100 text-center font-semibold text-blue-900">Training Attended</th>
                          ) : column === "training_date" ? null : (
                            <th key={column} scope="col" rowSpan={2} className="whitespace-nowrap font-semibold">{friendlyLabel(column)}</th>
                          ))}
                          {fields.some((field) => field.kind === "file") ? <th scope="col" rowSpan={2} className="whitespace-nowrap font-semibold">Supporting attachments</th> : null}
                          {user?.role === "Staff" ? <th scope="col" rowSpan={2} className="font-semibold">Actions</th> : null}
                        </tr>
                        <tr>
                          <th scope="col" className="whitespace-nowrap bg-blue-50 font-semibold text-blue-900">Name of Training</th>
                          <th scope="col" className="whitespace-nowrap bg-blue-50 font-semibold text-blue-900">Date</th>
                        </tr>
                      </>
                    ) : (
                      <tr>
                        {columns.map((column) => <th key={column} scope="col" className="whitespace-nowrap font-semibold">{friendlyLabel(column)}</th>)}
                        {fields.some((field) => field.kind === "file") ? <th scope="col" className="whitespace-nowrap font-semibold">Supporting attachments</th> : null}
                        {user?.role === "Staff" ? <th scope="col" className="font-semibold">Actions</th> : null}
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => {
                      const submissionId = Number(row.submission_id);
                      const pending = row.decision_status === "Pending";
                      return (
                        <tr key={submissionId} className="border-t border-slate-200 hover:bg-blue-50/40 focus-within:bg-blue-50/40">
                          {columns.map((column) => (
                              <td key={column}>
                                <div className={column === "authors" ? "max-w-xs whitespace-pre-line [overflow-wrap:anywhere]" : "max-w-xs [overflow-wrap:anywhere]"}>
                                  {column === "quarter_id" ? quarterLabel(quarters, row[column]) : <SubmissionTextCell field={column} value={row[column]} />}
                                </div>
                              </td>
                            ))}
                          {fields.some((field) => field.kind === "file") ? (
                            <td>
                              {hasSubmissionAttachments(row)
                                ? <SubmissionAttachmentLinks table={table} submissionId={submissionId} row={row} />
                                : "—"}
                            </td>
                          ) : null}
                          {user?.role === "Staff" ? (
                            <td>
                              {pending ? (
                                <div className="flex gap-2">
                                  <button type="button" className="btn btn-xs btn-outline" onClick={() => beginEdit(row)}>Edit</button>
                                  <button type="button" className="btn btn-xs btn-error btn-outline" onClick={() => remove(submissionId)}>Delete</button>
                                </div>
                              ) : table === "extension_programs" ? (
                                endDateEdit?.id === submissionId ? (
                                  <form onSubmit={updateEndDate} className="grid min-w-44 gap-2">
                                    <label className="grid gap-1 text-xs font-medium">
                                      Date ended (optional)
                                      <input type="date" value={endDateEdit.value} disabled={saving}
                                        onChange={(event) => setEndDateEdit({ id: submissionId, value: event.target.value })}
                                        className="input input-bordered w-full" />
                                    </label>
                                    {endDateError && <p role="alert" className="text-xs text-red-700">{endDateError}</p>}
                                    <div className="flex gap-2">
                                      <button type="submit" className="btn btn-xs btn-primary" disabled={saving}>{saving ? "Saving…" : "Save date"}</button>
                                      <button type="button" className="btn btn-xs btn-ghost" disabled={saving} onClick={() => setEndDateEdit(null)}>Cancel</button>
                                    </div>
                                  </form>
                                ) : (
                                  <button type="button" className="btn btn-xs btn-outline whitespace-nowrap" disabled={saving} onClick={() => {
                                    setEndDateError("");
                                    setEndDateEdit({ id: submissionId, value: String(row.date_ended ?? "") });
                                  }}>Update end date</button>
                                )
                              ) : <span className="whitespace-nowrap text-xs text-slate-500">Locked after review</span>}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
