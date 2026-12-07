"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeading from "../components/page-heading";
import { api, submissionAttachmentUrl, type User } from "@/lib/flask-api/client";
import { SUBMISSION_TABLE_LABELS } from "./table-labels";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "./quarter-select";

type SubmissionTable = { name: string };
const statuses = ["Pending", "Hold", "Accepted", "Rejected"] as const;
type Status = (typeof statuses)[number];

type Submission = Record<string, string | number | boolean | null> & {
  submission_type: string;
  submission_id: number;
  decision_status: Status;
};

function display(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "1" : "0";
  return String(value);
}

function rowKey(row: Submission) {
  return `${row.submission_type}:${row.submission_id}`;
}

function friendlyLabel(column: string) {
  const knownLabels: Record<string, string> = {
    decision_status: "Review status",
    quarter_id: "Quarter",
    drive_view_url: "Supporting attachment",
  };
  if (knownLabels[column]) return knownLabels[column];
  return column
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function tableLabel(name: string) {
  return SUBMISSION_TABLE_LABELS.find((table) => table.name === name)?.label ?? name;
}

export default function ReviewWorkspace({ form, initialQuarter = "" }: { form?: string; initialQuarter?: string }) {
  const [tables, setTables] = useState<SubmissionTable[]>([]);
  const [rows, setRows] = useState<Submission[]>([]);
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [quarterFilter, setQuarterFilter] = useState(initialQuarter);
  const [user, setUser] = useState<User | null>(null);
  const [tableFilter, setTableFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setLoading(true);
    setError("");
    const path = form ? `/submissions?table=${encodeURIComponent(form)}` : "/submissions";
    Promise.all([
      form ? [{ name: form }] : api<SubmissionTable[]>("/submission-tables", options),
      api<User>("/session", options),
      api<Submission[]>(path, options),
      api<SubmissionQuarter[]>("/submission-quarters", options),
    ]).then(([availableTables, currentUser, submissions, quarterOptions]) => {
      if (controller.signal.aborted) return;
      setTables(availableTables);
      setUser(currentUser);
      setRows(submissions);
      setQuarters(quarterOptions);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load submissions.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [form]);

  async function review(row: Submission, decision: Exclude<Submission["decision_status"], "Pending">) {
    const key = rowKey(row);
    const message = (remarks[key] ?? "").trim();
    if (decision !== "Accepted" && !message) return;
    setBusy(`${key}:${decision}`);
    setError("");
    setNotice("");
    try {
      const result = await api<{ decision_status: Submission["decision_status"] }>(`/submissions/${encodeURIComponent(row.submission_type)}/${row.submission_id}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, remarks: message }),
      });
      setRows((current) => current.map((item) =>
        rowKey(item) === key ? { ...item, decision_status: result.decision_status } : item
      ));
      setRemarks((current) => ({ ...current, [key]: "" }));
      setNotice(`Submission #${row.submission_id} is ${result.decision_status}. The staff member was notified.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save review.");
    } finally {
      setBusy("");
    }
  }

  const quarterRows = rows.filter((row) =>
    !quarterFilter || (quarterFilter === "unassigned" ? row.quarter_id == null : String(row.quarter_id) === quarterFilter)
  );
  const countsByForm = new Map<string, Record<Status, number>>(
    tables.map(({ name }) => [name, { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 }])
  );
  const totals: Record<Status, number> = { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 };
  for (const row of quarterRows) {
    const counts = countsByForm.get(row.submission_type);
    if (counts) counts[row.decision_status] += 1;
    totals[row.decision_status] += 1;
  }
  const visibleRows = quarterRows.filter((row) =>
    (!tableFilter || row.submission_type === tableFilter) &&
    (!statusFilter || row.decision_status === statusFilter)
  );

  return (
    <div>
      {form && (
        <Link className="mb-3 inline-block text-sm font-semibold text-blue-700 hover:underline" href={quarterFilter ? `/evaluator/submissions?quarter=${encodeURIComponent(quarterFilter)}` : "/evaluator/submissions"}>
          Back to Submissions
        </Link>
      )}
      <PageHeading
        title={form ? tableLabel(form) : user?.role === "Staff" ? "My Submissions" : "Review Submissions"}
        description={form
          ? "Review staff submissions and record a decision."
          : user?.role === "Admin" || user?.role === "Evaluator"
            ? "View staff submissions and their current decisions."
            : "View your submissions and their current decision status."}
      />
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : null}
      {notice ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

      <div className="workspace-panel mb-4 flex flex-wrap gap-3 p-4">
        {!form && (
          <label className="min-w-52 flex-1 text-sm font-medium">
            Table
            <select
              value={tableFilter}
              onChange={(event) => setTableFilter(event.target.value)}
              className="select select-bordered mt-1 block w-full"
            >
              <option value="">All tables</option>
              {tables.map(({ name }) => <option key={name} value={name}>{tableLabel(name)}</option>)}
            </select>
          </label>
        )}
        <label className="min-w-44 text-sm font-medium">
          Status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as Status | "")}
            className="select select-bordered mt-1 block w-full"
          >
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
      </div>

      {!loading && user && (
        <section className="workspace-panel mb-4 space-y-4 p-4 sm:p-5" aria-labelledby="submission-status-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="submission-status-heading" className="text-lg font-semibold">Submission status</h2>
            <label className="flex items-center gap-2 text-sm font-medium">
              Quarter
              <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} includeUnassigned />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th scope="col">Form</th>{statuses.map((status) => <th key={status} scope="col">{status}</th>)}<th scope="col">Total</th></tr>
              </thead>
              <tbody>
                {[...countsByForm].map(([form, counts]) => (
                  <tr key={form}>
                    <th scope="row">{tableLabel(form)}</th>
                    {statuses.map((status) => <td key={status}>{counts[status]}</td>)}
                    <td>{statuses.reduce((total, status) => total + counts[status], 0)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th scope="row">All forms</th>{statuses.map((status) => <td key={status}>{totals[status]}</td>)}<td>{quarterRows.length}</td></tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {loading ? <p className="workspace-panel workspace-status">Loading submissions…</p> : visibleRows.length > 0 ? (
        <div className="grid gap-4">
          {visibleRows.map((row) => {
            const key = rowKey(row);
            return (
              <article key={key} className="workspace-panel overflow-hidden p-4 sm:p-5">
                <header className="mb-4 flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{tableLabel(row.submission_type)}</h2>
                  <span className="workspace-chip">Submission #{row.submission_id}</span>
                  <span className={`workspace-chip ${row.decision_status === "Rejected" ? "text-red-700" : row.decision_status === "Accepted" ? "text-emerald-700" : row.decision_status === "Hold" ? "text-amber-800" : ""}`}>
                    {row.decision_status}
                  </span>
                </header>
                <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(row)
                    .filter(([name]) => name !== "submission_type" && name !== "drive_id" && name !== "drive_view_url")
                    .map(([name, value]) => (
                      <div key={name} className="min-w-0">
                        <dt className="text-xs font-semibold text-slate-500">{friendlyLabel(name)}</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-900">
                          {name === "quarter_id" ? quarterLabel(quarters, value) : display(value)}
                        </dd>
                      </div>
                    ))}
                  {typeof row.drive_view_url === "string" && row.drive_view_url ? (
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold text-slate-500">Supporting attachment</dt>
                      <dd className="mt-0.5 text-sm">
                        <a
                          href={/^https?:\/\//i.test(row.drive_view_url)
                            ? row.drive_view_url
                            : submissionAttachmentUrl(row.submission_type, row.submission_id)}
                          target={/^https?:\/\//i.test(row.drive_view_url) ? "_blank" : undefined}
                          rel={/^https?:\/\//i.test(row.drive_view_url) ? "noreferrer" : undefined}
                          className="font-semibold text-blue-700 underline underline-offset-2"
                        >
                          Open attachment
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {form && user?.role === "Evaluator" ? (
                  <div className="mt-4 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-medium text-slate-800">
                      Message to staff
                      <textarea
                        value={remarks[key] ?? ""}
                        aria-describedby={`message-help-${key}`}
                        disabled={busy !== ""}
                        maxLength={2000}
                        onChange={(event) => setRemarks((current) => ({ ...current, [key]: event.target.value }))}
                        className="textarea textarea-bordered mt-1 min-h-20 w-full"
                      />
                    </label>
                    <p id={`message-help-${key}`} className="mt-1 text-xs text-slate-600">A reason is required to Hold or Reject. The submitting staff member will see this message in Notifications.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-warning btn-outline btn-sm"
                        disabled={busy !== "" || !remarks[key]?.trim()}
                        onClick={() => review(row, "Hold")}
                      >
                        {busy === `${key}:Hold` ? "Saving…" : "Hold"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        disabled={busy !== ""}
                        onClick={() => review(row, "Accepted")}
                      >
                        {busy === `${key}:Accepted` ? "Saving…" : "Accept"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-error btn-outline btn-sm"
                        disabled={busy !== "" || !remarks[key]?.trim()}
                        onClick={() => review(row, "Rejected")}
                      >
                        {busy === `${key}:Rejected` ? "Saving…" : "Reject"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
