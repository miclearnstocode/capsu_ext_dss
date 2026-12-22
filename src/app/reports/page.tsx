"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckSquare, Download, Printer, X } from "lucide-react";
import PageHeading from "../components/page-heading";
import { api, attachmentUrl, type Campus, type Profile } from "@/lib/flask-api/client";
import {
  quarterOptionLabel,
  type CesoBarReport,
  type QuarterOption,
  type TrainingReport,
} from "@/lib/flask-api/reports";

const views = ["General", "CESO BAR"] as const;
type View = typeof views[number];
type Cell = string | number | null;
type Row = { key: string; cells: Cell[]; file?: string | null };
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const text = (value: Cell) => typeof value === "number" ? number.format(value) : value ?? "—";
const scores = [1, 2, 3, 4, 5] as const;

function reportTable(report: TrainingReport): { headers: string[]; rows: Row[] } {
  return {
    headers: ["Form", "Campus", "Training", "Venue", "Start", "End", "Days", "Duration weight", "Trainees",
      "Weighted trainees", "Surveyed", ...scores.map((score) => `Quality ${score}`),
      ...scores.map((score) => `Timeliness ${score}`), "Supporting document"],
    rows: report.activities.map((activity) => ({
      key: String(activity.form_id),
      file: activity.support_file_path,
      cells: [
        activity.form_id, activity.campus, activity.training, activity.venue, activity.date_from, activity.date_to,
        activity.duration, activity.duration_weight, activity.num_persons_trained, activity.weighted_trainees,
        activity.num_trainees_surveyed, ...scores.map((score) => activity[`quality_${score}`]),
        ...scores.map((score) => activity[`timeliness_${score}`]), activity.attachment_available || activity.support_file_path ? "Available" : "—",
      ],
    })),
  };
}

function quoteCsv(value: Cell) {
  if (value === null) return "";
  const cell = typeof value === "string" && /^[\s]*[=+\-@\t\r\n]/.test(value) ? `'${value}` : String(value);
  return `"${cell.replaceAll('"', '""')}"`;
}

function downloadCsv(report: TrainingReport, view: View) {
  const { headers, rows } = reportTable(report);
  const quarter = report.quarter;
  if (!quarter) return;
  const { totals } = report;
  const lines: Cell[][] = [
    [`${view} report`, quarterOptionLabel(quarter), report.scope],
    ...(view === "General" ? [
      ["Approved trainings", "Training days", "Trainees", "Weighted trainees", "Surveyed"],
      [totals.approved, totals.training_days, totals.trainees, totals.weighted_trainees, totals.surveyed],
      [],
    ] : []),
    headers,
    ...rows.map(({ cells }) => cells),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF", lines.map((row) => row.map(quoteCsv).join(",")).join("\r\n")], {
    type: "text/csv;charset=utf-8",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${view.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report-${quarterOptionLabel(quarter).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cesoBarRows(cesoBar: CesoBarReport, selectedProgramIds: Set<number>) {
  const quarterRows = cesoBar.quarters.map((q) => {
    const selectedInQuarter = cesoBar.extension_programs.filter(
      (program) => program.quarter_number === q.quarter_number && selectedProgramIds.has(program.submission_id),
    ).length;
    const hasQuarterActivity = q.has_partnerships || q.has_trainees || selectedInQuarter > 0;
    return {
      key: String(q.quarter_number),
      label: q.label,
      active_partnerships: q.active_partnerships,
      weighted_trainees: q.weighted_trainees,
      extension_programs: hasQuarterActivity ? selectedInQuarter : null,
    };
  });
  const totalPartnerships = quarterRows.reduce((sum, row) => sum + (row.active_partnerships ?? 0), 0);
  const totalTrainees = quarterRows.reduce((sum, row) => sum + (row.weighted_trainees ?? 0), 0);
  const totalPrograms = quarterRows.reduce((sum, row) => sum + (row.extension_programs ?? 0), 0);
  return {
    quarterRows,
    totals: {
      active_partnerships: totalPartnerships,
      weighted_trainees: totalTrainees,
      extension_programs: totalPrograms,
    },
  };
}

function downloadCesoBarCsv(cesoBar: CesoBarReport, selectedProgramIds: Set<number>) {
  const { quarterRows, totals } = cesoBarRows(cesoBar, selectedProgramIds);
  const lines: Cell[][] = [
    [`CESO BAR ${cesoBar.year}`, cesoBar.scope],
    [],
    ["Quarter", "Active Partnerships", "Weighted Trainees", "Extension Programs"],
    ...quarterRows.map((row) => [row.label, row.active_partnerships, row.weighted_trainees, row.extension_programs]),
    ["Total", totals.active_partnerships, totals.weighted_trainees, totals.extension_programs],
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF", lines.map((row) => row.map(quoteCsv).join(",")).join("\r\n")], {
    type: "text/csv;charset=utf-8",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `ceso-bar-${cesoBar.year}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ReportsPage() {
  const [view, setView] = useState<View>("General");
  const [quarters, setQuarters] = useState<QuarterOption[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [quarter, setQuarter] = useState("");
  const [campus, setCampus] = useState("");
  const [report, setReport] = useState<TrainingReport | null>(null);
  const [cesoBar, setCesoBar] = useState<CesoBarReport | null>(null);
  const [selectedProgramIds, setSelectedProgramIds] = useState<Set<number>>(new Set());
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [programSearch, setProgramSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [setupError, setSetupError] = useState("");
  const [reportError, setReportError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([api<QuarterOption[]>("/quarters", options), api<Profile>("/profile", options)])
      .then(async ([periods, profile]) => {
        const canSelectCampus = profile.role === "Admin" || profile.role === "Evaluator";
        const optionsList = canSelectCampus ? await api<Campus[]>("/campuses", options) : [];
        if (controller.signal.aborted) return;
        setQuarters(periods);
        setIsAdmin(canSelectCampus);
        setCampuses(optionsList);
        setQuarter(periods[0] ? String(periods[0].id) : "");
        if (!periods.length) setLoading(false);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSetupError(error.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!quarter) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ quarter });
    if (campus) query.set("campus", campus);
    Promise.all([
      api<TrainingReport>(`/reports?${query}`, { signal: controller.signal }),
      api<CesoBarReport>(`/reports/ceso-bar?${query}`, { signal: controller.signal }),
    ])
      .then(([data, cesoData]) => {
        if (controller.signal.aborted) return;
        setReport(data);
        setCesoBar(cesoData);
        const validIds = new Set(cesoData.extension_programs.map((program) => program.submission_id));
        const storageKey = `ceso-bar-programs:${cesoData.year}:${campus || "all"}`;
        try {
          const saved = window.localStorage.getItem(storageKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              setSelectedProgramIds(new Set(parsed.filter((id): id is number => typeof id === "number" && validIds.has(id))));
              return;
            }
          }
        } catch {
          // Ignore storage errors and fall back to empty selection.
        }
        setSelectedProgramIds(new Set());
      })
      .catch((error) => { if (!controller.signal.aborted) setReportError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [quarter, campus]);

  useEffect(() => {
    if (!cesoBar) return;
    const storageKey = `ceso-bar-programs:${cesoBar.year}:${campus || "all"}`;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...selectedProgramIds]));
    } catch {
      // Ignore storage errors.
    }
  }, [cesoBar, campus, selectedProgramIds]);

  const updateFilter = (update: (value: string) => void, value: string) => {
    setLoading(true);
    setReportError("");
    setReport(null);
    setCesoBar(null);
    update(value);
  };
  const table = report && view === "General" ? reportTable(report) : null;
  const cesoBarData = useMemo(() => (cesoBar ? cesoBarRows(cesoBar, selectedProgramIds) : null), [cesoBar, selectedProgramIds]);
  const filteredPrograms = useMemo(() => {
    if (!cesoBar) return [];
    const term = programSearch.trim().toLowerCase();
    return term
      ? cesoBar.extension_programs.filter((program) => (program.program_name ?? "").toLowerCase().includes(term))
      : cesoBar.extension_programs;
  }, [cesoBar, programSearch]);
  const totals = report?.totals;

  return (
    <div className="report-page">
      <PageHeading title="Training Reports" description="Review training activities, verification progress, and survey results by quarter." />
      <div className="workspace-panel mb-4 flex flex-wrap items-end gap-4 p-4 print:hidden">
        <label className="block min-w-40 text-sm font-semibold">
          Reporting quarter
          <select value={quarter} onChange={(event) => updateFilter(setQuarter, event.target.value)} className="select mt-2">
            {quarters.length === 0 && <option value="">No reporting quarters</option>}
            {quarters.map((item) => <option key={item.id} value={item.id}>{quarterOptionLabel(item)}</option>)}
          </select>
        </label>
        {isAdmin && (
          <label className="block min-w-44 text-sm font-semibold">
            Campus
            <select value={campus} onChange={(event) => updateFilter(setCampus, event.target.value)} className="select mt-2">
              <option value="">University-wide</option>
              {campuses.map((item) => <option key={item.id} value={item.id}>{item.campus}</option>)}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <button
            disabled={(view === "CESO BAR" ? !cesoBar : !report?.quarter) || loading}
            type="button"
            className="btn btn-outline"
            onClick={() => {
              if (view === "CESO BAR" && cesoBar) {
                downloadCesoBarCsv(cesoBar, selectedProgramIds);
              } else if (report && view !== "CESO BAR") {
                downloadCsv(report, view);
              }
            }}
          >
            <Download aria-hidden="true" className="size-4" /> CSV
          </button>
          <button disabled={(view === "CESO BAR" ? !cesoBar : !report?.quarter) || loading} type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer aria-hidden="true" className="size-4" /> Print
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2 print:hidden" role="group" aria-label="Report type">
        {views.map((item) => (
          <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}
            className={`btn ${view === item ? "btn-primary" : "btn-outline"}`}>
            {item} Report
          </button>
        ))}
      </div>

      {setupError || reportError ? <p role="alert" className="workspace-error">{setupError || reportError}</p>
        : loading ? <LoadingSkeleton variant="table" rows={6} label="Loading report" />
        : view === "CESO BAR" ? (
          !cesoBar || !cesoBarData ? <p className="workspace-panel workspace-status">No CESO BAR data available.</p> : (
            <section className="workspace-panel report-content" aria-labelledby="report-heading">
              <header className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-6">
                <div>
                  <h2 id="report-heading" className="text-xl font-semibold">CESO BAR {cesoBar.year}</h2>
                  <p className="mt-1 text-sm text-[#38516e]">{cesoBar.scope}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline print:hidden"
                  onClick={() => setProgramModalOpen(true)}
                >
                  <CheckSquare aria-hidden="true" className="size-4" />
                  Select Extension Programs ({selectedProgramIds.size}/{cesoBar.extension_programs.length})
                </button>
              </header>
              <div className="px-4 pb-4 sm:px-6">
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {([
                    ["Active Partnerships", cesoBarData.totals.active_partnerships],
                    ["Weighted Trainees", cesoBarData.totals.weighted_trainees],
                    ["Extension Programs", cesoBarData.totals.extension_programs],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-blue-50 p-3">
                      <dt className="text-xs text-[#38516e]">{label}</dt>
                      <dd className="mt-1 text-xl font-semibold">{text(value)}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-sm text-[#38516e]">
                  Active Partnerships sum approved Linkages partner agency counts. Weighted Trainees sum approved Trainings weighted trainee counts. Extension Programs count approved titles you select as BOR-approved and conducted.
                </p>
              </div>
              <div className="workspace-table-frame" tabIndex={0} role="region" aria-label="CESO BAR report table">
                <table className="workspace-table">
                  <thead>
                    <tr>
                      <th scope="col">Quarter</th>
                      <th scope="col">Active Partnerships</th>
                      <th scope="col">Weighted Trainees</th>
                      <th scope="col">Extension Programs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cesoBarData.quarterRows.map((row) => (
                      <tr key={row.key}>
                        <td>{row.label}</td>
                        <td>{row.active_partnerships === null ? "—" : text(row.active_partnerships)}</td>
                        <td>{row.weighted_trainees === null ? "—" : text(row.weighted_trainees)}</td>
                        <td>{row.extension_programs === null ? "—" : text(row.extension_programs)}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-semibold">
                      <td>Total</td>
                      <td>{text(cesoBarData.totals.active_partnerships)}</td>
                      <td>{text(cesoBarData.totals.weighted_trainees)}</td>
                      <td>{text(cesoBarData.totals.extension_programs)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )
        )
        : !report?.quarter || !table || !totals ? <p className="workspace-panel workspace-status">No reporting quarters are configured.</p>
        : (
          <section className="workspace-panel report-content" aria-labelledby="report-heading">
            <header className="p-4 sm:p-6">
              <h2 id="report-heading" className="text-xl font-semibold">{view} Report</h2>
              <p className="mt-1 text-sm text-[#38516e]">{report.scope} · {quarterOptionLabel(report.quarter)}</p>
              {view === "General" && (
                <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {([
                    ["Approved trainings", totals.approved], ["Training days", totals.training_days],
                    ["Trainees", totals.trainees], ["Weighted trainees", totals.weighted_trainees], ["Surveyed", totals.surveyed],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-blue-50 p-3">
                      <dt className="text-xs text-[#38516e]">{label}</dt>
                      <dd className="mt-1 text-xl font-semibold">{text(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </header>
            {table.rows.length ? (
              <div className="workspace-table-frame" tabIndex={0} role="region" aria-label={`${view} report table`}>
                <table className="workspace-table">
                  <thead><tr>{table.headers.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
                  <tbody>
                    {table.rows.map((row) => (
                      <tr key={row.key}>
                        {row.cells.map((cell, index) => {
                          const content: ReactNode = row.file && index === row.cells.length - 1
                            ? <a href={attachmentUrl(row.file)} className="font-semibold text-blue-700 underline">Download</a>
                            : text(cell);
                          return <td key={table.headers[index]}>{content}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="workspace-status">No approved training records for this quarter.</p>}
          </section>
        )}

      {programModalOpen && cesoBar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ceso-programs-modal-title"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 id="ceso-programs-modal-title" className="text-lg font-semibold text-slate-950">
                  Select Extension Programs ({cesoBar.year})
                </h3>
                <p className="text-xs text-slate-600">
                  Choose approved extension programs conducted and approved in the BOR to include in the CESO BAR count.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Close"
                onClick={() => setProgramModalOpen(false)}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </header>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <input
                type="search"
                value={programSearch}
                onChange={(event) => setProgramSearch(event.target.value)}
                placeholder="Search extension program title…"
                aria-label="Search extension program title"
                className="input input-bordered input-sm min-w-0 flex-1 bg-white"
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedProgramIds(new Set(cesoBar.extension_programs.map((program) => program.submission_id)))}
              >
                Select all
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedProgramIds(new Set())}
              >
                Clear all
              </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {filteredPrograms.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-600">
                  {cesoBar.extension_programs.length === 0
                    ? `No approved extension programs found for ${cesoBar.year}.`
                    : "No extension programs match your search."}
                </p>
              ) : (
                filteredPrograms.map((program) => {
                  const checked = selectedProgramIds.has(program.submission_id);
                  return (
                    <label
                      key={program.submission_id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                        checked ? "border-blue-300 bg-blue-50/60" : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          setSelectedProgramIds((current) => {
                            const next = new Set(current);
                            if (event.target.checked) {
                              next.add(program.submission_id);
                            } else {
                              next.delete(program.submission_id);
                            }
                            return next;
                          });
                        }}
                        className="checkbox checkbox-primary checkbox-sm mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900">{program.program_name}</p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {program.quarter_number ? `Q${program.quarter_number}` : "Unmapped quarter"}
                          {program.status ? ` · ${program.status}` : ""}
                          {cesoBar.scope === "University-wide" ? ` · ${program.campus}` : ""}
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
              <span className="text-sm text-slate-600">
                {selectedProgramIds.size} of {cesoBar.extension_programs.length} selected
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setProgramModalOpen(false)}>
                Done
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
