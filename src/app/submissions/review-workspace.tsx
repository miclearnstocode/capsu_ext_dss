"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, CalendarDays, ClipboardList, Eye, FileText, Paperclip, X } from "lucide-react";
import Link from "next/link";
import PageHeading from "../components/page-heading";
import { api, type User } from "@/lib/flask-api/client";
import { cellValue, friendlyLabel, SUBMISSION_TABLE_LABELS } from "./table-labels";
import SubmissionAttachmentLinks, { AttachmentEmbed, hasSubmissionAttachments, submissionAttachmentItems, type SubmissionRecord } from "./submission-attachments";
import SubmissionTextCell from "./submission-text-cell";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "./quarter-select";

type SubmissionTable = { name: string };
const statuses = ["Pending", "Hold", "Accepted", "Rejected"] as const;
type Status = (typeof statuses)[number];

type Submission = SubmissionRecord & {
  submission_type: string;
  submission_id: number;
  decision_status: Status;
};

function rowKey(row: Submission) {
  return `${row.submission_type}:${row.submission_id}`;
}

function tableLabel(name: string) {
  return SUBMISSION_TABLE_LABELS.find((table) => table.name === name)?.label ?? name;
}

const statusColors: Record<Status, string> = {
  Pending: "text-blue-800",
  Hold: "text-amber-800",
  Accepted: "text-emerald-700",
  Rejected: "text-red-700",
};

function submissionTitle(row: Submission) {
  const fields = ["program_name", "project_name", "demo_project_name", "title", "award_title", "adopter_name", "faculty_name", "student_name", "event_title"];
  for (const field of fields) {
    const value = row[field];
    if (typeof value === "string" && value.trim()) return value;
  }
  return tableLabel(row.submission_type);
}

function StatusChip({ status }: { status: Status }) {
  return <span className={`workspace-chip ${statusColors[status]}`}>{status}</span>;
}

const overviewFields = [
  "program_name", "project_name", "demo_project_name", "title", "award_title", "event_title",
  "adopter_name", "faculty_name", "student_name", "description", "mandated_priority_program",
  "training_name", "training_type", "scope", "venue", "place", "is_published", "is_utilized", "is_profitable_enterprise",
];
const dateFields = [
  "date_started", "start_date", "date_from", "training_date", "service_date", "date_attended",
  "award_date", "date_published", "date_ended", "date_to", "duration",
];
const fullWidthFields = new Set([
  "program_name", "project_name", "demo_project_name", "title", "award_title", "event_title", "description",
  "authors", "participants", "partner_agencies", "remarks", "support_docs", "support_link", "competency",
  "competency_area_level", "expertise_skill",
]);

function SubmissionDetails({ row, quarters, grouped = false, showAttachments = false }: {
  row: Submission;
  quarters: SubmissionQuarter[];
  grouped?: boolean;
  showAttachments?: boolean;
}) {
  const entries = Object.entries(row).filter(([name]) =>
    !["submission_type", "drive_id", "drive_view_url", "attachments"].includes(name) &&
    (!grouped || (name !== "submission_id" && name !== "user_id"))
  );

  function renderFields(fields: typeof entries) {
    return fields.map(([name, value]) => (
      <div key={name} className={`${fullWidthFields.has(name) ? "sm:col-span-2 " : ""}${grouped ? "min-w-0" : "min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4"}`}>
        <dt className="text-xs font-semibold text-slate-500">{friendlyLabel(name)}</dt>
        <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold text-slate-900">
          {name === "quarter_id" ? quarterLabel(quarters, value)
            : grouped && name === "decision_status" ? <StatusChip status={row.decision_status} />
            : grouped && name === "support_link" ? <SubmissionTextCell field={name} value={value} />
            : grouped ? cellValue(value)
            : <SubmissionTextCell field={name} value={value} />}
        </dd>
      </div>
    ));
  }

  if (grouped) {
    const available = new Map(entries);
    const overview = row.submission_type === "extension_programs" ? "Program information"
      : row.submission_type === "extension_projects" || row.submission_type === "viable_demo_projects" ? "Project information"
      : "Overview";
    const groups = [
      { label: overview, fields: overviewFields },
      { label: "Dates", fields: dateFields },
      { label: "Reporting and status", fields: ["quarter_id", "status", "decision_status"] },
      { label: "People and partners", fields: ["authors", "presenter_name", "participants", "awarding_body", "partner_agencies", "department", "competency", "competency_area_level", "expertise_skill"] },
      { label: "Measures and ratings", fields: [
        "clients_served", "clients_surveyed", "persons_trained", "persons_trained_weighted", "trainees_surveyed",
        "net_income", "extension_hours", "annual_roi", "irr",
        ...entries.map(([name]) => name).filter((name) => /^(advisory|course|timeliness)_rating_\d+$/.test(name)).sort(),
      ] },
      { label: "Notes", fields: ["remarks", "support_docs"] },
    ];
    const cards = groups.map(({ label, fields }) => ({
      label,
      entries: fields.flatMap((name) => {
        if (!available.has(name)) return [];
        const entry: (typeof entries)[number] = [name, available.get(name)];
        available.delete(name);
        return [entry];
      }),
    }));
    cards.push({ label: "Additional details", entries: Array.from(available) });

    return (
      <div className="grid gap-3">
        {cards.filter(({ entries }) => entries.length > 0).map(({ label, entries }) => (
          <section key={label} className="workspace-panel min-w-0 p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-950">{label}</h3>
            <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{renderFields(entries)}</dl>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {entries.some(([name]) => name === "description") && (
        <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-slate-50 p-4 sm:p-5" aria-labelledby="submission-description-heading">
          <h3 id="submission-description-heading" className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FileText size={17} className="text-blue-700" />
            Description
          </h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
            {cellValue(entries.find(([name]) => name === "description")?.[1])}
          </p>
        </section>
      )}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="submission-information-heading">
        <h3 id="submission-information-heading" className="mb-3 text-sm font-semibold text-slate-950">Submission details</h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          {renderFields(entries.filter(([name]) => name !== "description"))}
        </dl>
      </section>
      {showAttachments && hasSubmissionAttachments(row) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="submission-attachments-heading">
          <h3 id="submission-attachments-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-950">
            <Paperclip size={17} className="text-blue-700" />
            Supporting documents
          </h3>
          <SubmissionAttachmentLinks table={row.submission_type} submissionId={row.submission_id} row={row} />
        </section>
      )}
    </div>
  );
}

function ReviewAttachments({ row }: { row: Submission }) {
  const [selected, setSelected] = useState("");
  const items = submissionAttachmentItems(row.submission_type, row.submission_id, row);
  const active = items.find(({ key }) => key === selected) ?? items[0];

  return (
    <section className="workspace-panel min-w-0 p-4" aria-labelledby="review-attachments-heading">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id="review-attachments-heading" className="text-sm font-semibold text-slate-950">Supporting attachments</h3>
        {active && (
          <a href={active.href} target={active.external ? "_blank" : undefined}
            rel={active.external ? "noreferrer" : undefined} className="text-xs font-semibold text-blue-700 underline underline-offset-2">
            {active.external ? "Open original" : "Download PDF"}
          </a>
        )}
      </header>
      {active ? (
        <>
          {items.length > 1 ? (
            <div className="mb-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
              <p className="border-b border-slate-100 px-3 py-1.5 text-xs tabular-nums text-slate-600" role="status">
                File {active.number} of {items.length}
              </p>
              <ol aria-label="Choose a supporting attachment" className="max-h-32 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
                {items.map(({ key, name, number }) => (
                  <li key={key}>
                    <button type="button" aria-pressed={active.key === key} aria-controls="review-attachment-preview"
                      onClick={() => setSelected(key)}
                      className="flex w-full cursor-pointer items-baseline gap-2 px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 aria-pressed:bg-blue-100 aria-pressed:font-semibold aria-pressed:text-blue-900">
                      <span aria-hidden="true" className="shrink-0 tabular-nums">{number}.</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="mb-3 text-xs font-medium text-slate-700 [overflow-wrap:anywhere]">{active.name}</p>
          )}
          <div id="review-attachment-preview" className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <AttachmentEmbed key={active.key} item={active} className="block h-[min(58dvh,32rem)] min-h-64 w-full border-0 bg-slate-100 lg:h-[clamp(28rem,67dvh,54rem)]" />
          </div>
        </>
      ) : <p className="text-sm text-slate-600">No supporting attachments.</p>}
    </section>
  );
}

function ScrollToSubmissions() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const results = document.getElementById("submission-results");
    if (!results) return;

    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.boundingClientRect.top > (entry.rootBounds?.bottom ?? window.innerHeight));
    });
    observer.observe(results);
    return () => observer.disconnect();
  }, []);

  return (
    <a href="#submission-results" aria-hidden={!visible} tabIndex={visible ? undefined : -1}
      className={`fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 inline-flex items-center gap-2 rounded-full bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 motion-safe:transition-[opacity,transform] sm:right-6 ${visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
      onClick={(event) => {
        const results = document.getElementById("submission-results");
        if (!results) return;
        event.preventDefault();
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        results.scrollIntoView({ block: "start", behavior: reducedMotion ? "instant" : "smooth" });
        results.focus({ preventScroll: true });
      }}>
      <ArrowDown aria-hidden="true" className="size-4" />
      Scroll down to submissions
    </a>
  );
}

export default function ReviewWorkspace({ form, initialQuarter = "" }: { form?: string; initialQuarter?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const statusSelect = useRef<HTMLSelectElement>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState("");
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
    if (user?.role !== "Evaluator" || busy || (decision !== "Accepted" && !message)) return;
    setBusy(`${key}:${decision}`);
    setReviewError("");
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
      setNotice(`Decision saved: ${result.decision_status}. The staff member was notified.`);
    } catch (cause) {
      setReviewError(cause instanceof Error ? cause.message : "Unable to save review.");
    } finally {
      setBusy("");
    }
  }

  const visibleRows = rows.filter((row) =>
    (!quarterFilter || (quarterFilter === "unassigned" ? row.quarter_id == null : String(row.quarter_id) === quarterFilter)) &&
    (!tableFilter || row.submission_type === tableFilter) &&
    (!statusFilter || row.decision_status === statusFilter)
  );
  const countsByForm = new Map<string, Record<Status, number>>(
    tables.filter(({ name }) => !tableFilter || name === tableFilter)
      .map(({ name }) => [name, { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 }])
  );
  const totals: Record<Status, number> = { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 };
  for (const row of visibleRows) {
    const counts = countsByForm.get(row.submission_type);
    if (counts) counts[row.decision_status] += 1;
    totals[row.decision_status] += 1;
  }

  const isEvaluator = user?.role === "Evaluator";
  const activeRow = rows.find((row) => rowKey(row) === activeKey);

  const rowsByForm = new Map<string, Submission[]>();
  if (isEvaluator) {
    for (const row of visibleRows) {
      const group = rowsByForm.get(row.submission_type);
      if (group) group.push(row);
      else rowsByForm.set(row.submission_type, [row]);
    }
  }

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
      {notice && !activeRow ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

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
            ref={statusSelect}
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
                <tr><th scope="row">{form || tableFilter ? "Total" : "All forms"}</th>{statuses.map((status) => <td key={status}>{totals[status]}</td>)}<td>{visibleRows.length}</td></tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {loading ? <LoadingSkeleton variant="table" rows={7} label="Loading submissions" /> : visibleRows.length > 0 ? (
        isEvaluator ? (
          <section id="submission-results" tabIndex={-1} className="scroll-mt-4" aria-labelledby="evaluator-list-heading">
            <header className="mb-3 flex items-center justify-between gap-3">
              <h2 ref={listHeading} id="evaluator-list-heading" tabIndex={-1} className="text-base font-semibold">Submissions</h2>
              <span className="workspace-chip">{visibleRows.length}</span>
            </header>
            <div className="grid gap-3">
              {Array.from(rowsByForm, ([formName, submissions]) => (
                <section key={formName} className="workspace-panel overflow-hidden" aria-labelledby={`review-form-${formName}`}>
                  <h3 id={`review-form-${formName}`} className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 sm:px-5">
                    {tableLabel(formName)}
                  </h3>
                  <ul className="divide-y divide-slate-200">
                    {submissions.map((row) => (
                      <li key={rowKey(row)}>
                        <button type="button" aria-haspopup="dialog"
                          className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-5"
                          onClick={(event) => {
                            trigger.current = event.currentTarget;
                            setActiveKey(rowKey(row));
                            setReviewError("");
                            setNotice("");
                            dialog.current?.showModal();
                          }}>
                          <span className="block truncate font-semibold text-slate-950">{submissionTitle(row)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        ) : (
          <div id="submission-results" tabIndex={-1} className="grid scroll-mt-4 gap-4">
            {visibleRows.map((row) => (
              <button
                key={rowKey(row)}
                type="button"
                aria-haspopup="dialog"
                className="group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  setActiveKey(rowKey(row));
                  dialog.current?.showModal();
                }}
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-500 via-teal-500 to-blue-600" />
                <span className="flex flex-wrap items-center justify-between gap-4 p-4 pl-5 sm:p-5 sm:pl-6">
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-50 to-emerald-50 text-blue-800 ring-1 ring-blue-100">
                        <ClipboardList size={21} strokeWidth={1.8} />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold tracking-tight text-slate-950">{submissionTitle(row)}</h2>
                        <p className="mt-1 text-sm text-slate-600">{tableLabel(row.submission_type)} | Submission #{row.submission_id}</p>
                      </div>
                    </div>
                    <div className="mt-3 pl-14"><StatusChip status={row.decision_status} /></div>
                  </div>
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-blue-200 text-blue-800 transition group-hover:border-blue-700 group-hover:bg-blue-50">
                    <Eye size={18} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        )
      ) : null}

      {!loading && visibleRows.length > 0 && <ScrollToSubmissions />}

      {(isEvaluator || user?.role === "Staff") && (
        <dialog ref={dialog} aria-labelledby="review-dialog-title"
          onCancel={(event) => { if (event.target === event.currentTarget && busy) event.preventDefault(); }}
          onClose={(event) => {
            if (event.target !== event.currentTarget) return;
            setActiveKey(null);
            (trigger.current?.isConnected ? trigger.current : listHeading.current ?? statusSelect.current)?.focus({ preventScroll: true });
          }}
          className={`fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] ${isEvaluator ? "max-w-[96rem]" : "max-w-5xl"} overflow-hidden rounded-2xl bg-white text-slate-950 shadow-2xl backdrop:bg-slate-950/55`}>
          <div className="flex max-h-[calc(100dvh-1.5rem)] min-h-0 flex-col">
            {isEvaluator ? (
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <h2 id="review-dialog-title" className="break-words text-lg font-semibold">{activeRow ? submissionTitle(activeRow) : "Submission details"}</h2>
                </div>
                <button type="button" className="btn btn-sm btn-ghost" disabled={Boolean(busy)} autoFocus onClick={() => dialog.current?.close()}>Close</button>
              </header>
            ) : (
              <header className="relative flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-5 sm:px-8 sm:py-6">
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-amber-400 to-blue-700" />
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-50 to-emerald-100 text-blue-900 ring-1 ring-blue-100 sm:size-16">
                    <ClipboardList size={28} strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-blue-800">{activeRow ? tableLabel(activeRow.submission_type) : "Submission"}</p>
                    <h2 id="review-dialog-title" className="break-words text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{activeRow ? submissionTitle(activeRow) : "Submission details"}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {activeRow && <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">Submission #{activeRow.submission_id}</span>}
                      {activeRow && <StatusChip status={activeRow.decision_status} />}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {activeRow && (activeRow.date_started ?? activeRow.start_date ?? activeRow.date_from ?? activeRow.training_date ?? activeRow.service_date ?? activeRow.date_attended ?? activeRow.award_date ?? activeRow.date_published) != null && (
                    <div className="hidden items-center gap-2 border-l border-slate-200 pl-4 sm:flex">
                      <CalendarDays size={21} className="text-blue-800" />
                      <div>
                        <p className="text-xs text-slate-500">Date Started</p>
                        <p className="text-sm font-semibold text-slate-900">{cellValue(activeRow.date_started ?? activeRow.start_date ?? activeRow.date_from ?? activeRow.training_date ?? activeRow.service_date ?? activeRow.date_attended ?? activeRow.award_date ?? activeRow.date_published)}</p>
                      </div>
                    </div>
                  )}
                  <button type="button" aria-label="Close submission details" className="grid size-10 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700" autoFocus onClick={() => dialog.current?.close()}>
                    <X size={21} />
                  </button>
                </div>
              </header>
            )}
            {activeRow && (
              <>
                <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
                  {isEvaluator ? (
                    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                      <section className="min-w-0" aria-label="Submission details">
                        <SubmissionDetails row={activeRow} quarters={quarters} grouped />
                      </section>
                      <ReviewAttachments key={activeKey} row={activeRow} />
                    </div>
                  ) : (
                    <section className="min-w-0" aria-label="Submission details">
                      <SubmissionDetails row={activeRow} quarters={quarters} showAttachments />
                    </section>
                  )}
                </div>
                {isEvaluator && <footer aria-label="Review decision" className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
                  <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                    <div className="min-w-0">
                      <label className="block text-sm font-medium text-slate-800">
                        Message to staff
                        <textarea value={remarks[rowKey(activeRow)] ?? ""} aria-describedby="review-message-help"
                          disabled={Boolean(busy)} maxLength={2000} rows={2}
                          onChange={(event) => setRemarks((current) => ({ ...current, [rowKey(activeRow)]: event.target.value }))}
                          className="textarea textarea-bordered mt-1 min-h-14 w-full resize-none" />
                      </label>
                      <p id="review-message-help" className="mt-1 text-xs text-slate-600">A reason is required to Hold or Reject.</p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {([
                        ["Accepted", "Accept", "btn-success"],
                        ["Hold", "Hold", "btn-warning btn-outline"],
                        ["Rejected", "Reject", "btn-error btn-outline"],
                      ] as const).map(([decision, label, className]) => (
                        <button key={decision} type="button" className={`btn btn-sm ${className}`}
                          disabled={Boolean(busy) || (decision !== "Accepted" && !remarks[rowKey(activeRow)]?.trim())}
                          onClick={() => review(activeRow, decision)}>
                          {busy === `${rowKey(activeRow)}:${decision}` ? "Saving…" : label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {reviewError && <p className="workspace-error mt-2" role="alert">{reviewError}</p>}
                  {notice && <p className="mt-2 text-sm text-emerald-800" role="status">{notice}</p>}
                </footer>}
              </>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
