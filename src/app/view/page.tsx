"use client";

import { useEffect, useState } from "react";
import PageHeading from "../components/page-heading";
import { api, submissionAttachmentUrl } from "@/lib/flask-api/client";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "../submissions/quarter-select";
import { cellValue, friendlyLabel, isExternalAttachment, SUBMISSION_TABLE_LABELS } from "../submissions/table-labels";

type Submission = Record<string, string | number | boolean | null> & {
  submission_type: string;
  submission_id: number;
  drive_view_url?: string | null;
};

const HIDDEN_COLUMNS = new Set(["submission_type", "drive_id", "drive_view_url"]);

export default function ViewRecordsPage() {
  const [rows, setRows] = useState<Submission[]>([]);
  const [form, setForm] = useState("");
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [quarterFilter, setQuarterFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      api<Submission[]>("/submissions", options),
      api<SubmissionQuarter[]>("/submission-quarters", options),
    ])
      .then(([records, quarterOptions]) => {
        if (controller.signal.aborted) return;
        setRows(records);
        setQuarters(quarterOptions);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Unable to load submission records.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const forms = new Map<string, string>(SUBMISSION_TABLE_LABELS.map(({ name, label }) => [name, label]));
  const groups = new Map<string, Submission[]>();
  for (const row of rows) {
    const name = row.submission_type;
    if (!forms.has(name)) forms.set(name, friendlyLabel(name));
    if (form && name !== form) continue;
    if (quarterFilter && String(row.quarter_id) !== quarterFilter) continue;
    const group = groups.get(name);
    if (group) group.push(row);
    else groups.set(name, [row]);
  }

  return (
    <div>
      <PageHeading title="View Records" description="Browse submitted records and their review status by form." />
      <div className="workspace-panel mb-4 flex flex-wrap gap-4 p-4">
        <label className="grid min-w-44 gap-1 text-sm font-semibold">
          Form
          <select
            className="select select-bordered w-full"
            value={form}
            onChange={(event) => setForm(event.target.value)}
          >
            <option value="">All forms</option>
            {Array.from(forms, ([name, label]) => <option key={name} value={name}>{label}</option>)}
          </select>
        </label>
        <label className="grid min-w-44 gap-1 text-sm font-semibold">
          Quarter
          <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} />
        </label>
      </div>

      {error ? <p role="alert" className="workspace-error">{error}</p> : loading ? (
        <p role="status" className="workspace-panel workspace-status">Loading records…</p>
      ) : groups.size === 0 ? (
        <p className="workspace-panel workspace-status">
          {form || quarterFilter ? "No records match these filters." : "No records have been submitted yet."}
        </p>
      ) : (
        <div className="grid min-w-0 gap-4">
          {Array.from(groups, ([name, records]) => {
            const headingId = `records-${name}`;
            const columns = Object.keys(records[0]).filter((key) => !HIDDEN_COLUMNS.has(key));
            const hasAttachments = records.some((row) => row.drive_view_url);
            return (
              <section key={name} className="workspace-panel min-w-0 overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <h2 id={headingId} className="text-lg font-semibold tracking-tight">{forms.get(name)}</h2>
                  <span className="workspace-chip">{records.length} {records.length === 1 ? "record" : "records"}</span>
                </header>
                <div className="workspace-table-frame" tabIndex={0} role="region" aria-labelledby={headingId}>
                  <table className="workspace-table">
                    <thead>
                      <tr>
                        {columns.map((column) => <th key={column} scope="col">{friendlyLabel(column)}</th>)}
                        {hasAttachments && <th scope="col">{friendlyLabel("drive_view_url")}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((row) => {
                        const attachment = row.drive_view_url;
                        const external = attachment ? isExternalAttachment(attachment) : false;
                        return (
                          <tr key={row.submission_id}>
                            {columns.map((column) => (
                              <td key={column}>
                                <div className="max-w-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
                                  {column === "quarter_id" ? quarterLabel(quarters, row[column]) : cellValue(row[column])}
                                </div>
                              </td>
                            ))}
                            {hasAttachments && (
                              <td>
                                {attachment ? (
                                  <a
                                    href={external ? attachment : submissionAttachmentUrl(name, row.submission_id)}
                                    target={external ? "_blank" : undefined}
                                    rel={external ? "noreferrer" : undefined}
                                    className="whitespace-nowrap font-semibold text-blue-700 underline underline-offset-2"
                                  >
                                    Open attachment
                                  </a>
                                ) : "—"}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
