"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, CalendarDays, ClipboardList, Eye, FileText, Paperclip, Search, X } from "lucide-react";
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
  submitter_name?: string | null;
  decision_status: Status;
};

function rowKey(row: Submission) {
  return `${row.submission_type}:${row.submission_id}`;
}

function tableLabel(name: string) {
  return SUBMISSION_TABLE_LABELS.find((table) => table.name === name)?.label ?? name;
}

const statusColors: Record<Status, string> = {
  Pending: "bg-blue-50 text-blue-800",
  Hold: "bg-amber-50 text-amber-800",
  Accepted: "bg-emerald-50 text-emerald-800",
  Rejected: "bg-red-50 text-red-800",
};

const statusLabels: Record<Status, string> = {
  Pending: "Pending", Hold: "On hold", Accepted: "Accepted", Rejected: "Rejected",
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
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {statusLabels[status]}
  </span>;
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
    !["submission_type", "drive_id", "drive_view_url", "attachments", "submitter_name"].includes(name) &&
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
      { label: "People and partners", fields: ["authors", "presenter_name", "participants", "awarding_body", "partner_agencies", "num_partner_agencies", "department", "competency", "competency_area_level", "expertise_skill"] },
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
            {active.external ? "Open original" : "Download"}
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
  const statusButton = useRef<HTMLButtonElement>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [tables, setTables] = useState<SubmissionTable[]>([]);
  const [rows, setRows] = useState<Submission[]>([]);
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [quarterFilter, setQuarterFilter] = useState(initialQuarter);
  const [user, setUser] = useState<User | null>(null);
  const [tableFilter, setTableFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [search, setSearch] = useState("");
  const [retry, setRetry] = useState(0);
  const [mobilePanel, setMobilePanel] = useState<"details" | "attachments">("details");
  const [decisionChoice, setDecisionChoice] = useState<Exclude<Status, "Pending"> | "">("");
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
  }, [form, retry]);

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
      if (form) dialog.current?.close();
    } catch (cause) {
      setReviewError(cause instanceof Error ? cause.message : "Unable to save review.");
    } finally {
      setBusy("");
    }
  }

  const query = search.trim().toLowerCase();
  const searchedId = /^#?(\d+)$/.exec(query)?.[1];
  const matchingRows = rows.filter((row) =>
    (!quarterFilter || (quarterFilter === "unassigned" ? row.quarter_id == null : String(row.quarter_id) === quarterFilter)) &&
    (!tableFilter || row.submission_type === tableFilter) &&
    (!query || submissionTitle(row).toLowerCase().includes(query) || row.submitter_name?.toLowerCase().includes(query) ||
      (searchedId && String(row.submission_id).includes(searchedId)))
  );
  const visibleRows = matchingRows.filter((row) => !statusFilter || row.decision_status === statusFilter);
  const filterTotals: Record<Status, number> = { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 };
  for (const row of matchingRows) filterTotals[row.decision_status] += 1;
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
  const isStaff = user?.role === "Staff";
  const activeRow = rows.find((row) => rowKey(row) === activeKey);
  const activeRemarks = activeRow ? remarks[rowKey(activeRow)] ?? "" : "";

  function openReview(row: Submission, button: HTMLButtonElement) {
    trigger.current = button;
    setActiveKey(rowKey(row));
    setMobilePanel("details");
    setDecisionChoice("");
    setReviewError("");
    setNotice("");
    dialog.current?.showModal();
  }

  return (
    <div className={form ? "mx-auto max-w-6xl" : undefined}>
      {form && (
        <Link className="mb-4 inline-flex items-center gap-2 rounded-md text-sm font-semibold text-blue-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700" href={quarterFilter ? `/evaluator/submissions?quarter=${encodeURIComponent(quarterFilter)}` : "/evaluator/submissions"}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          Review queue
        </Link>
      )}
      <PageHeading
        title={form ? tableLabel(form) : isStaff ? "My Submissions" : "Review Submissions"}
        description={form
          ? "Review submissions, check supporting documents, and record your decision."
          : isStaff
            ? "View your submissions and their current decision status."
            : "View submission totals by form, quarter, and review status."}
      />
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : null}
      {notice && !activeRow ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

      {form ? (
        error ? (
          <button type="button" className="btn btn-outline" onClick={() => setRetry((current) => current + 1)}>
            Retry loading submissions
          </button>
        ) : !loading && (
          <section className="mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Filter submissions">
            <div className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,16rem)] sm:gap-4 sm:px-5">
              <label className="block min-w-0 text-sm font-semibold text-slate-800">
                Search submissions
                <span className="relative mt-1.5 block">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-slate-500" />
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by title, submitter, or ID" className="input input-bordered w-full pl-9" />
                </span>
              </label>
              <label className="block min-w-0 text-sm font-semibold text-slate-800">
                Reporting quarter
                <span className="mt-1.5 block">
                  <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} includeUnassigned />
                </span>
              </label>
            </div>
            <div role="group" aria-label="Submission status" className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
              {(["", ...statuses] as const).map((status) => (
                <button key={status} ref={status === "" ? statusButton : undefined} type="button" aria-pressed={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 aria-pressed:border-blue-700 aria-pressed:bg-blue-50 aria-pressed:text-blue-900">
                  {status ? statusLabels[status] : "All"}
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 tabular-nums">{status ? filterTotals[status] : matchingRows.length}</span>
                </button>
              ))}
            </div>
          </section>
        )
      ) : (
        <>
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
        </>
      )}

      {loading ? <LoadingSkeleton variant="table" rows={7} label="Loading submissions" /> : visibleRows.length > 0 ? (
        isEvaluator ? (
          form ? (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="evaluator-list-heading">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-4 sm:px-5">
                <h2 ref={listHeading} id="evaluator-list-heading" tabIndex={-1} className="text-base font-semibold text-slate-950">Submissions</h2>
                <p role="status" className="text-sm tabular-nums text-slate-600">{visibleRows.length} {visibleRows.length === 1 ? "submission" : "submissions"}</p>
              </header>
              <ul className="divide-y divide-slate-100">
                {visibleRows.map((row) => (
                  <li key={rowKey(row)}>
                    <button type="button" aria-haspopup="dialog"
                      onClick={(event) => openReview(row, event.currentTarget)}
                      className="group grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-4 text-left hover:bg-blue-50/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:items-center sm:gap-4 sm:px-5">
                      <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-800"><FileText aria-hidden="true" className="size-5" /></span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-slate-950 sm:text-base">{submissionTitle(row)}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 sm:text-sm">
                          <span>Submitted by: <strong className="font-semibold text-slate-800">{row.submitter_name || "Name unavailable"}</strong></span>
                          <span>{quarterLabel(quarters, row.quarter_id)}</span>
                          {hasSubmissionAttachments(row) && <span className="inline-flex items-center gap-1"><Paperclip aria-hidden="true" className="size-3.5" /> Attachments</span>}
                        </span>
                        <span className="mt-2 block sm:hidden"><StatusChip status={row.decision_status} /></span>
                      </span>
                      <span className="flex items-center gap-3 self-center">
                        <span className="hidden sm:inline-flex"><StatusChip status={row.decision_status} /></span>
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-800">
                          <span className="hidden md:inline">Review</span><ArrowRight aria-hidden="true" className="size-4" />
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null
        ) : isStaff ? (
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
        ) : null
      ) : form && !error ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <ClipboardList aria-hidden="true" className="mx-auto mb-3 size-6 text-blue-800" />
          <h2 ref={listHeading} tabIndex={-1} className="font-semibold text-slate-950">{search || statusFilter || quarterFilter ? "No matching submissions" : "No submissions yet"}</h2>
          {(search || statusFilter || quarterFilter) && (
            <button type="button" className="btn btn-outline mt-4" onClick={() => { setSearch(""); setStatusFilter(""); setQuarterFilter(""); }}>
              Clear filters
            </button>
          )}
        </section>
      ) : null}

      {!form && isStaff && !loading && visibleRows.length > 0 && <ScrollToSubmissions />}

      {((isEvaluator && form) || isStaff) && (
        <dialog ref={dialog} aria-labelledby="review-dialog-title"
          onCancel={(event) => { if (event.target === event.currentTarget && busy) event.preventDefault(); }}
          onClose={(event) => {
            if (event.target !== event.currentTarget) return;
            setActiveKey(null);
            (trigger.current?.isConnected ? trigger.current : listHeading.current ?? statusButton.current ?? statusSelect.current)?.focus({ preventScroll: true });
          }}
          className={`fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] ${isEvaluator ? "max-w-[96rem]" : "max-w-5xl"} overflow-hidden rounded-2xl bg-white text-slate-950 shadow-2xl backdrop:bg-slate-950/55`}>
          <div className="flex max-h-[calc(100dvh-1.5rem)] min-h-0 flex-col">
            {isEvaluator ? (
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
                <div className="min-w-0">
                  <h2 id="review-dialog-title" className="line-clamp-2 break-words text-lg font-semibold tracking-tight sm:text-xl">{activeRow ? submissionTitle(activeRow) : "Submission details"}</h2>
                  {activeRow && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 sm:text-sm">
                    <span>Submitted by: <strong className="font-semibold text-slate-800">{activeRow.submitter_name || "Name unavailable"}</strong></span>
                    <span>{quarterLabel(quarters, activeRow.quarter_id)}</span>
                    <StatusChip status={activeRow.decision_status} />
                  </div>}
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
                {form && isEvaluator && (
                  <div role="group" aria-label="Review sections" className="flex shrink-0 gap-2 border-b border-slate-200 px-4 py-2 lg:hidden">
                    {(["details", "attachments"] as const).map((panel) => (
                      <button key={panel} type="button" aria-pressed={mobilePanel === panel}
                        onClick={() => setMobilePanel(panel)}
                        className="min-h-9 cursor-pointer rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                        {panel === "details" ? "Submission details" : "Attachments"}
                      </button>
                    ))}
                  </div>
                )}
                <div className={`min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 ${form && isEvaluator ? "bg-slate-50" : ""}`}>
                  {isEvaluator ? (
                    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                      <section className={`min-w-0 ${form && mobilePanel !== "details" ? "hidden lg:block" : ""}`} aria-label="Submission details">
                        <SubmissionDetails row={activeRow} quarters={quarters} grouped />
                      </section>
                      <div className={`min-w-0 ${form && mobilePanel !== "attachments" ? "hidden lg:block" : ""}`}>
                        <ReviewAttachments key={activeKey} row={activeRow} />
                      </div>
                    </div>
                  ) : (
                    <section className="min-w-0" aria-label="Submission details">
                      <SubmissionDetails row={activeRow} quarters={quarters} showAttachments />
                    </section>
                  )}
                </div>
                {isEvaluator && form ? (
                  <footer aria-label="Review decision" className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
                    <form className="grid gap-2 sm:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)_auto] sm:items-start sm:gap-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!decisionChoice) return;
                        if (decisionChoice !== "Accepted" && !activeRemarks.trim()) {
                          setReviewError("Enter a reason before saving.");
                          event.currentTarget.querySelector("textarea")?.focus();
                          return;
                        }
                        void review(activeRow, decisionChoice);
                      }}>
                      <label className="block text-sm font-semibold text-slate-800">
                        Decision
                        <select className="select select-bordered mt-1 block w-full" value={decisionChoice} required disabled={Boolean(busy)}
                          onChange={(event) => {
                            setDecisionChoice(event.target.value as typeof decisionChoice);
                            setReviewError("");
                          }}>
                          <option value="" disabled>Choose a decision</option>
                          <option value="Accepted">Accept</option>
                          <option value="Hold">Put on hold</option>
                          <option value="Rejected">Reject</option>
                        </select>
                      </label>
                      <label className="block min-w-0 text-sm font-semibold text-slate-800">
                        Message to staff <span className="font-normal text-slate-600">{decisionChoice === "Hold" || decisionChoice === "Rejected" ? "(required)" : "(optional)"}</span>
                        <textarea className="textarea textarea-bordered mt-1 block min-h-11 w-full resize-y" value={activeRemarks}
                          maxLength={2000} rows={1} disabled={Boolean(busy)} required={decisionChoice === "Hold" || decisionChoice === "Rejected"}
                          onChange={(event) => {
                            const message = event.target.value;
                            setRemarks((current) => ({ ...current, [rowKey(activeRow)]: message }));
                          }} />
                      </label>
                      <button type="submit" className="btn btn-primary sm:mt-6" disabled={Boolean(busy) || !decisionChoice}>
                        {busy ? "Saving…" : "Save decision"}
                      </button>
                    </form>
                    {reviewError && <p className="workspace-error mt-2" role="alert">{reviewError}</p>}
                  </footer>
                ) : null}
              </>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
