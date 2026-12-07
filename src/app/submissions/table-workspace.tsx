"use client";

import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import PageHeading from "../components/page-heading";
import { api, submissionAttachmentUrl, type User } from "@/lib/flask-api/client";
import { cellValue, friendlyLabel, isExternalAttachment, SUBMISSION_TABLE_LABELS } from "./table-labels";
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
type Submission = Record<string, string | number | boolean | null>;

const EMPTY_VALUE = "";

function submissionFields(fields: Field[]) {
  const visible = fields.filter(({ name }) => name !== "drive_id" && name !== "drive_view_url");
  if (!visible.some(({ name }) => name === "attachment") && fields.some(({ name }) => name === "drive_view_url")) {
    return [...visible, { name: "attachment", kind: "file", required: false, nullable: true } satisfies Field];
  }
  return visible;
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

export default function SubmissionTableWorkspace({ table, reportingPeriod }: {
  table: string;
  reportingPeriod?: { quarters: SubmissionQuarter[]; quarter: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [definition, setDefinition] = useState<SubmissionTable | null>(null);
  const [rows, setRows] = useState<Submission[]>([]);
  const [standaloneQuarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [standaloneQuarterFilter, setQuarterFilter] = useState("");
  const quarters = reportingPeriod?.quarters ?? standaloneQuarters;
  const quarterFilter = reportingPeriod?.quarter ?? standaloneQuarterFilter;
  const [user, setUser] = useState<User | null>(null);
  const [values, setValues] = useState<Record<string, string | number | boolean>>({});
  const [attachment, setAttachment] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const needsQuarter = reportingPeriod?.quarter === "" && editingId === null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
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
    setValues(initialValues(submissionFields(selected.fields)));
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

  const fields = useMemo(() => submissionFields(definition?.fields ?? []), [definition]);
  const visibleRows = quarterFilter ? rows.filter((row) => String(row.quarter_id) === quarterFilter) : rows;
  const columns = Object.keys(rows[0] ?? {}).filter((column) => column !== "drive_id" && column !== "drive_view_url");

  function setField(name: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function beginEdit(row: Submission) {
    const next = initialValues(fields);
    for (const field of fields) {
      const value = row[field.name];
      next[field.name] = value === null || value === undefined ? EMPTY_VALUE : value;
    }
    setEditingId(Number(row.submission_id));
    setValues(next);
    setAttachment(null);
    setNotice("");
    setError("");
    if (reportingPeriod) {
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setValues(initialValues(fields));
    setAttachment(null);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || needsQuarter) return;
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const path = `/submissions/${encodeURIComponent(table)}${editingId === null ? "" : `/${editingId}`}`;
      const body = new FormData();
      for (const [name, value] of Object.entries(values)) {
        if (name === "attachment" || (name === "quarter_id" && editingId !== null && value === EMPTY_VALUE)) continue;
        const text = String(value);
        body.append(name, name === "authors"
          ? text.split("\n").map((author) => author.trim()).filter(Boolean).join("\n")
          : text);
      }
      if (reportingPeriod && editingId === null) body.set("quarter_id", reportingPeriod.quarter);
      if (attachment) body.append("attachment", attachment);
      await api(path, {
        method: editingId === null ? "POST" : "PATCH",
        body,
      });
      await refresh();
      if (!reportingPeriod) setQuarterFilter((current) => current ? String(values.quarter_id) : current);
      form.reset();
      setEditingId(null);
      setAttachment(null);
      setNotice(editingId === null ? "Submission created." : "Submission updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save submission.");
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

      {loading ? <p className="workspace-panel workspace-status">Loading submissions…</p> : (
        <>
          {user?.role === "Staff" && definition ? (
            <form ref={formRef} onSubmit={submit} className="workspace-panel mb-6 space-y-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold">{editingId === null ? "New submission" : `Edit submission ${editingId}`}</h2>
              {reportingPeriod && (
                <p className="text-sm text-slate-600">
                  {needsQuarter
                    ? "Select a reporting quarter on the Submission Forms page to create a submission."
                    : `Reporting quarter: ${quarterLabel(quarters, Number(editingId === null ? reportingPeriod.quarter : values.quarter_id))}`}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => {
                  if (reportingPeriod && field.name === "quarter_id") return null;
                  const value = values[field.name] ?? EMPTY_VALUE;
                  const label = field.kind === "file" ? "Supporting attachment" : friendlyLabel(field.name);
                  const currentAttachment = editingId === null
                    ? null
                    : rows.find((row) => Number(row.submission_id) === editingId)?.drive_view_url;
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
                              value={author}
                              required={field.required && index === 0 && !authors.slice(1).some((name) => name.trim())}
                              onChange={(event) => {
                                const next = [...authors];
                                next[index] = event.target.value;
                                setField(field.name, next.join("\n"));
                              }}
                              className="input input-bordered min-w-0 flex-1"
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
                      <label key={field.name} className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          name={field.name}
                          checked={value === true || value === 1 || value === "1"}
                          onChange={(event) => setField(field.name, event.target.checked)}
                          className="checkbox checkbox-primary"
                        />
                        {label}
                      </label>
                    );
                  }
                  return (
                    <label key={field.name} className={field.kind === "textarea" ? "sm:col-span-2" : ""}>
                      <span className="mb-1.5 block text-sm font-medium text-slate-800">
                        {label}{field.required ? <span aria-hidden="true"> *</span> : null}
                      </span>
                      {field.kind === "file" ? (
                        <div>
                          {editingId !== null && typeof rows.find((row) => Number(row.submission_id) === editingId)?.drive_view_url === "string" ? (
                            <p className="mb-2 text-sm text-slate-600">
                              Existing attachment saved. Choose a file to replace it, or{" "}
                              <a
                                href={typeof currentAttachment === "string" && isExternalAttachment(currentAttachment)
                                  ? currentAttachment
                                  : submissionAttachmentUrl(table, editingId)}
                                className="font-semibold text-blue-700 underline"
                              >
                                open it
                              </a>.
                            </p>
                          ) : null}
                          <input
                            key={editingId ?? "new"}
                            name="attachment"
                            type="file"
                            accept=".pdf,application/pdf"
                            onChange={(event) => {
                              const input = event.currentTarget;
                              const file = input.files?.[0] ?? null;
                              if (file && !/\.pdf$/i.test(file.name)) {
                                input.setCustomValidity("Choose a PDF file.");
                                setAttachment(null);
                                setError("Choose a PDF file.");
                                return;
                              }
                              input.setCustomValidity("");
                              setAttachment(file);
                              setError("");
                            }}
                            className="file-input file-input-bordered w-full"
                          />
                          <p className="mt-1 text-xs text-slate-500">PDF only, up to 20 MB.</p>
                        </div>
                      ) : field.kind === "textarea" ? (
                        <textarea
                          name={field.name}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="textarea textarea-bordered min-h-24 w-full"
                        />
                      ) : field.name === "quarter_id" ? (
                        <QuarterSelect
                          quarters={quarters}
                          required
                          value={String(value)}
                          onChange={(quarter) => setField(field.name, quarter)}
                        />
                      ) : field.kind === "select" ? (
                        <select
                          name={field.name}
                          value={String(value)}
                          required={field.required}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="select select-bordered w-full"
                        >
                          <option value="">Select…</option>
                          {(field.choices ?? []).map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                        </select>
                      ) : (
                        <input
                          name={field.name}
                          type={field.kind === "integer" || field.kind === "decimal" ? "number" : field.kind}
                          step={field.kind === "integer" ? "1" : field.kind === "decimal" ? "any" : undefined}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="input input-bordered w-full"
                        />
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn btn-primary" disabled={saving || needsQuarter || (!reportingPeriod && quarters.length === 0)}>
                  {saving ? "Saving…" : editingId === null ? "Create submission" : "Save changes"}
                </button>
                {editingId !== null ? (
                  <button type="button" className="btn btn-ghost" onClick={cancelEdit} disabled={saving}>
                    Cancel edit
                  </button>
                ) : null}
              </div>
              {quarters.length === 0 && <p className="text-sm text-slate-600">No reporting quarters are configured.</p>}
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
                    <tr>
                      {columns.map((column) => <th key={column} scope="col" className="whitespace-nowrap font-semibold">{friendlyLabel(column)}</th>)}
                      {fields.some((field) => field.kind === "file") ? <th scope="col" className="whitespace-nowrap font-semibold">Supporting attachment</th> : null}
                      {user?.role === "Staff" ? <th scope="col" className="font-semibold">Actions</th> : null}
                    </tr>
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
                                  {column === "quarter_id" ? quarterLabel(quarters, row[column]) : cellValue(row[column])}
                                </div>
                              </td>
                            ))}
                          {fields.some((field) => field.kind === "file") ? (
                            <td>
                              {typeof row.drive_view_url === "string" && row.drive_view_url ? (
                                <a
                                  href={isExternalAttachment(row.drive_view_url)
                                    ? row.drive_view_url
                                    : submissionAttachmentUrl(table, submissionId)}
                                  target={isExternalAttachment(row.drive_view_url) ? "_blank" : undefined}
                                  rel={isExternalAttachment(row.drive_view_url) ? "noreferrer" : undefined}
                                  className="whitespace-nowrap font-semibold text-blue-700 underline underline-offset-2"
                                >
                                  Open attachment
                                </a>
                              ) : "—"}
                            </td>
                          ) : null}
                          {user?.role === "Staff" ? (
                            <td>
                              {pending ? (
                                <div className="flex gap-2">
                                  <button type="button" className="btn btn-xs btn-outline" onClick={() => beginEdit(row)}>Edit</button>
                                  <button type="button" className="btn btn-xs btn-error btn-outline" onClick={() => remove(submissionId)}>Delete</button>
                                </div>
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
