"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { useEffect, useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import PageHeading from "../components/page-heading";
import { api, attachmentUrl, type Campus, type Profile } from "@/lib/flask-api/client";
import { quarterOptionLabel, type QuarterOption, type SurveySummary, type TrainingReport } from "@/lib/flask-api/reports";

const views = ["General", "Monitoring", "Evaluation"] as const;
type View = typeof views[number];
type Cell = string | number | null;
type Row = { key: string; cells: Cell[]; file?: string | null };
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const text = (value: Cell) => typeof value === "number" ? number.format(value) : value ?? "—";
const scores = [1, 2, 3, 4, 5] as const;
const percent = (value: number | null) => value === null ? null : `${number.format(value)}%`;
const monitoringFields = [
  ["a1_rec_impl_programs", "A1 implemented programs"],
  ["a1_a", "A1.a"],
  ["a2_num_benef_serv", "A2 beneficiaries served"],
  ["a3_comm_rated_good_or_better", "A3 rated Good or better"],
  ["a3_a_rated_timeliness_good_or_better", "A3.a timeliness rated Good or better"],
  ["a4_num_adopters_engaged", "A4 adopters engaged"],
  ["a5_num_impact_assesment", "A5 impact assessments"],
  ["a5_a", "A5.a"],
  ["a5_b_awards_related_extension", "A5.b extension awards"],
  ["a5_1_num_technologies", "A5.1 technologies"],
  ["a5_2_num_viable_demo", "A5.2 viable demos"],
  ["a6_funding_extension_services", "A6 extension funding"],
  ["a6_1_utilization_rate_all_funds", "A6.1 funds utilization (%)"],
  ["a7_supp_environment", "A7 supporting environment"],
  ["b_linkages", "B linkages"],
  ["c_publication_num", "C publications"],
  ["d_institutionalized_monitoring", "D institutionalized monitoring"],
  ["e_num_extension_activities_featured", "E activities featured"],
  ["f_hrcesce", "F HRCESCE"],
] as const;

function reportTable(report: TrainingReport, view: View): { headers: string[]; rows: Row[] } {
  if (view === "General") {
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

  const groups = [
    ...report.campuses.map((campus) => ({
      ...campus,
      label: campus.campus,
      monitoring: report.monitoring.find((entry) => entry.campus_id === campus.id),
    })),
    ...(report.scope === "University-wide"
      ? [{ ...report.totals, label: "University-wide total", monitoring: report.university_monitoring }]
      : []),
  ];
  if (view === "Monitoring") {
    return {
      headers: ["Campus", "Submitted", "Pending", "Hold", "Approved", "Rejected", "Supporting documents",
        "Approval rate", ...monitoringFields.map(([, label]) => label)],
      rows: groups.map((group) => ({
        key: group.label,
        cells: [group.label, group.submitted, group.pending, group.hold, group.approved, group.rejected, group.supporting_documents,
          percent(group.submitted ? group.approved / group.submitted * 100 : null),
          ...monitoringFields.map(([key]) => {
            const value = group.monitoring?.[key];
            return typeof value === "number" ? value : null;
          })],
      })),
    };
  }

  const surveyCells = (summary: SurveySummary) => [
    ...summary.counts, summary.responses, summary.average, percent(summary.good_or_better_percent),
  ];
  return {
    headers: ["Campus", ...["Quality", "Timeliness"].flatMap((label) => [
      ...scores.map((score) => `${label} ${score}`), `${label} responses`, `${label} average / 5`, `${label} 3–5`,
    ])],
    rows: groups.map((group) => ({
      key: group.label,
      cells: [group.label, ...surveyCells(group.quality), ...surveyCells(group.timeliness)],
    })),
  };
}

function quoteCsv(value: Cell) {
  if (value === null) return "";
  const cell = typeof value === "string" && /^[\s]*[=+\-@\t\r\n]/.test(value) ? `'${value}` : String(value);
  return `"${cell.replaceAll('"', '""')}"`;
}

function downloadCsv(report: TrainingReport, view: View) {
  const { headers, rows } = reportTable(report, view);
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
  link.download = `${view.toLowerCase()}-report-${quarterOptionLabel(quarter).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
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
  const [loading, setLoading] = useState(true);
  const [setupError, setSetupError] = useState("");
  const [reportError, setReportError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([api<QuarterOption[]>("/quarters", options), api<Profile>("/profile", options)])
      .then(async ([periods, profile]) => {
        const admin = profile.role === "Admin";
        const optionsList = admin ? await api<Campus[]>("/campuses", options) : [];
        if (controller.signal.aborted) return;
        setQuarters(periods);
        setIsAdmin(admin);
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
    api<TrainingReport>(`/reports?${query}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setReport(data); })
      .catch((error) => { if (!controller.signal.aborted) setReportError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [quarter, campus]);

  const updateFilter = (update: (value: string) => void, value: string) => {
    setLoading(true);
    setReportError("");
    setReport(null);
    update(value);
  };
  const table = report ? reportTable(report, view) : null;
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
          <button disabled={!report?.quarter || loading} type="button" className="btn btn-outline" onClick={() => report && downloadCsv(report, view)}>
            <Download aria-hidden="true" className="size-4" /> CSV
          </button>
          <button disabled={!report?.quarter || loading} type="button" className="btn btn-primary" onClick={() => window.print()}>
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
        : !report?.quarter || !table || !totals ? <p className="workspace-panel workspace-status">No reporting quarters are configured.</p>
        : (
          <section className="workspace-panel report-content" aria-labelledby="report-heading">
            <header className="p-4 sm:p-6">
              <h2 id="report-heading" className="text-xl font-semibold">{view} Report</h2>
              <p className="mt-1 text-sm text-[#515d82]">{report.scope} · {quarterOptionLabel(report.quarter)}</p>
              {view === "General" && (
                <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {([
                    ["Approved trainings", totals.approved], ["Training days", totals.training_days],
                    ["Trainees", totals.trainees], ["Weighted trainees", totals.weighted_trainees], ["Surveyed", totals.surveyed],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-blue-50 p-3">
                      <dt className="text-xs text-[#515d82]">{label}</dt>
                      <dd className="mt-1 text-xl font-semibold">{text(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {view === "Monitoring" && (
                <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {([
                    ["Submitted", totals.submitted], ["Pending", totals.pending], ["Hold", totals.hold], ["Approved", totals.approved],
                    ["Rejected", totals.rejected], ["Supporting documents", totals.supporting_documents],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-blue-50 p-3">
                      <dt className="text-xs text-[#515d82]">{label}</dt>
                      <dd className="mt-1 text-xl font-semibold">{text(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {view === "Monitoring" && (
                <p className="mt-3 text-sm text-[#515d82]">
                  Verification counts come from submitted trainings. When campus monitoring entries exist, the university total sums their count indicators and averages reported funds-utilization rates.
                </p>
              )}
              {view === "Evaluation" && (
                <p className="mt-3 text-sm text-[#515d82]">
                  Approved trainings only. Average scores are weighted by response count. The 3–5 columns show the share rated Good or better.
                </p>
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
            ) : <p className="workspace-status">{
              view === "General" ? "No approved training records for this quarter."
                : view === "Monitoring" ? "No campus records available for this quarter."
                  : "No campus records available."
            }</p>}
          </section>
        )}
    </div>
  );
}
