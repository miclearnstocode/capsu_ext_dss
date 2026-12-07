"use client";

import { useCallback, useEffect, useState } from "react";
import PageHeading from "../components/page-heading";
import { api, submissionAttachmentUrl, type User } from "@/lib/flask-api/client";
import { SUBMISSION_TABLE_LABELS } from "./table-labels";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "./quarter-select";

type SubmissionTable = { name: string };
type Submission = Record<string, string | number | boolean | null> & {
  submission_type: string;
  submission_id: number;
  decision_status: "Pending" | "Accepted" | "Rejected";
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

export default function ReviewWorkspace() {
  const [tables, setTables] = useState<SubmissionTable[]>([]);
  const [rows, setRows] = useState<Submission[]>([]);
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [quarterFilter, setQuarterFilter] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [tableFilter, setTableFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    const params = new URLSearchParams();
    if (tableFilter) params.set("table", tableFilter);
    if (statusFilter) params.set("decision_status", statusFilter);
    const suffix = params.size ? `?${params.toString()}` : "";
    const [availableTables, currentUser, submissions, quarterOptions] = await Promise.all([
      api<SubmissionTable[]>("/submission-tables"),
      api<User>("/session"),
      api<Submission[]>(`/submissions${suffix}`),
      api<SubmissionQuarter[]>("/submission-quarters"),
    ]);
    setTables(availableTables);
    setUser(currentUser);
    setRows(submissions);
    setQuarters(quarterOptions);
  }, [statusFilter, tableFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    refresh()
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load submissions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh]);

  async function review(row: Submission, decision: "Accepted" | "Rejected") {
    const key = rowKey(row);
    setBusy(`${key}:${decision}`);
    setError("");
    setNotice("");
    try {
      await api(`/submissions/${encodeURIComponent(row.submission_type)}/${row.submission_id}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, remarks: remarks[key] ?? "" }),
      });
      await refresh();
      setNotice(`Submission ${row.submission_id} in ${row.submission_type} marked ${decision}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save review.");
    } finally {
      setBusy("");
    }
  }

  const visibleRows = quarterFilter ? rows.filter((row) => String(row.quarter_id) === quarterFilter) : rows;

  return (
    <div>
      <PageHeading
        title={user?.role === "Admin" ? "Review Submissions" : "My Submissions"}
        description={user?.role === "Admin"
          ? "Review entries across all submission tables. The status updates from both admins' decisions."
          : "View your submissions and their current decision status."}
      />
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : null}
      {notice ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

      <div className="workspace-panel mb-4 flex flex-wrap gap-3 p-4">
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
        <label className="min-w-44 text-sm font-medium">
          decision_status
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="select select-bordered mt-1 block w-full"
          >
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </label>
        <label className="grid min-w-44 gap-1 text-sm font-medium">
          Quarter
          <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} />
        </label>
      </div>

      {loading ? <p className="workspace-panel workspace-status">Loading submissions…</p> : visibleRows.length === 0 ? (
        <p className="workspace-panel p-5 text-sm text-slate-600">No submissions match these filters.</p>
      ) : (
        <div className="grid gap-4">
          {visibleRows.map((row) => {
            const key = rowKey(row);
            return (
              <article key={key} className="workspace-panel overflow-hidden p-4 sm:p-5">
                <header className="mb-4 flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{tableLabel(row.submission_type)}</h2>
                  <span className="workspace-chip">submission_id: {row.submission_id}</span>
                  <span className={`workspace-chip ${row.decision_status === "Rejected" ? "text-red-700" : row.decision_status === "Accepted" ? "text-emerald-700" : ""}`}>
                    decision_status: {row.decision_status}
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
                {user?.role === "Admin" ? (
                  <div className="mt-4 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-medium text-slate-800">
                      Optional remarks
                      <textarea
                        value={remarks[key] ?? ""}
                        maxLength={2000}
                        onChange={(event) => setRemarks((current) => ({ ...current, [key]: event.target.value }))}
                        className="textarea textarea-bordered mt-1 min-h-20 w-full"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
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
                        disabled={busy !== ""}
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
      )}
    </div>
  );
}
