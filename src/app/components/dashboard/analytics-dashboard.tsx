"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChartColumn, ChartPie, Check, ClipboardCheck, Clock3, Database, FileText, GraduationCap, Star, UsersRound, X } from "lucide-react";
import { api } from "@/lib/flask-api/client";
import { quarterOptionLabel, type QuarterOption, type ReportTotals, type TrainingReport } from "@/lib/flask-api/reports";
import TrendChart from "./trend-chart";
import { LoadingSkeleton, Skeleton } from "../loading-skeleton";
import styles from "./dashboard.module.css";

const tiles = [
  ["Submitted forms", FileText, "submitted"],
  ["Pending review", Clock3, "pending"],
  ["On hold", Clock3, "hold"],
  ["Accepted submissions", Check, "approved"],
  ["Rejected submissions", X, "rejected"],
  ["Training days", CalendarDays, "training_days"],
  ["Trainees", UsersRound, "trainees"],
  ["Weighted trainees", GraduationCap, "weighted_trainees"],
  ["Trainees surveyed", UsersRound, "surveyed"],
  ["Quality rating / 5", Star, "quality"],
  ["Timeliness rating / 5", Clock3, "timeliness"],
  ["Training supporting documents", Database, "supporting_documents"],
] as const;
const tones = [["#def4fd", "#0047ab"], ["#ffebd7", "#a75209"], ["#ddf7e5", "#147845"], ["#ecddfc", "#7631c1"], ["#dcf4f5", "#087883"]] as const;
const submissionStatuses = [
  ["Pending", "Pending", "#f9a94e"],
  ["On hold", "Hold", "#0047ab"],
  ["Accepted", "Accepted", "#43be77"],
  ["Rejected", "Rejected", "#9659ee"],
] as const;
const numbers = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
type SubmissionStatus = typeof submissionStatuses[number][1];
type FormSubmissionSummary = { form: string; counts: Record<SubmissionStatus, number> };

const submissionMetricKeys = new Set(["submitted", "pending", "hold", "approved", "rejected"]);

function valueOf(totals: ReportTotals, key: typeof tiles[number][2]) {
  const value = totals[key];
  return typeof value === "number" ? value : value.average;
}

function isFirstQuarter(option: QuarterOption) {
  if ("quarter" in option) return option.quarter === 1;
  return /\b(?:q(?:uarter)?\s*1|1st\s*q(?:uarter)?|first\s*q(?:uarter)?)\b/i.test(option.label);
}

export default function AnalyticsDashboard({ admin = false, canSubmit = false, loadingShell = false }: {
  admin?: boolean;
  canSubmit?: boolean;
  loadingShell?: boolean;
}) {
  const [quarters, setQuarters] = useState<QuarterOption[]>([]);
  const [selected, setSelected] = useState("");
  const [quarterStatus, setQuarterStatus] = useState("Loading reporting quarters…");
  const [result, setResult] = useState<{ quarter: string; report: TrainingReport | null; status: string } | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{ quarter: string; forms: FormSubmissionSummary[]; error: string } | null>(null);
  useEffect(() => {
    if (loadingShell) return;
    const controller = new AbortController();
    api<QuarterOption[]>("/quarters", { signal: controller.signal }).then((items) => {
      if (controller.signal.aborted) return;
      setQuarters(items);
      if (items.length) setSelected(String((items.find(isFirstQuarter) ?? items[0]).id));
      else setQuarterStatus("No reporting quarters are configured.");
    }).catch((error) => { if (!controller.signal.aborted) setQuarterStatus(error.message); });
    return () => controller.abort();
  }, [loadingShell]);
  useEffect(() => {
    if (loadingShell || !selected) return;
    const controller = new AbortController();
    api<TrainingReport>(`/reports?quarter=${encodeURIComponent(selected)}&summary=1`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({ quarter: selected, report: data, status: data.scope });
      }).catch((error) => {
        if (!controller.signal.aborted) setResult({ quarter: selected, report: null, status: error.message });
      });
    return () => controller.abort();
  }, [loadingShell, selected]);
  useEffect(() => {
    if (loadingShell || !selected) return;
    const controller = new AbortController();
    api<{ forms: FormSubmissionSummary[] }>(`/dashboard/submission-summary?quarter=${encodeURIComponent(selected)}`, { signal: controller.signal })
      .then(({ forms }) => {
        if (controller.signal.aborted) return;
        setSubmissionResult({ quarter: selected, forms, error: "" });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSubmissionResult({
            quarter: selected,
            forms: [],
            error: error instanceof Error ? error.message : "Unable to load form submissions.",
          });
        }
      });
    return () => controller.abort();
  }, [loadingShell, selected]);

  const current = result?.quarter === selected ? result : null;
  const report = current?.report ?? null;
  const currentSubmissionResult = submissionResult?.quarter === selected ? submissionResult : null;
  const formSummaryLoading = loadingShell || (selected ? !currentSubmissionResult : quarterStatus.startsWith("Loading"));
  const formSummary = currentSubmissionResult?.forms ?? [];
  const formSummaryCounts = submissionStatuses.reduce((counts, [, status]) => {
    counts[status] = formSummary.reduce((total, form) => total + form.counts[status], 0);
    return counts;
  }, {} as Record<SubmissionStatus, number>);
  const totalSubmissions = Object.values(formSummaryCounts).reduce((total, count) => total + count, 0);
  const status = selected ? current?.status ?? "Loading training metrics…" : quarterStatus;
  const loading = loadingShell || (selected ? !current : quarterStatus.startsWith("Loading"));
  const history = report?.history ?? [];
  const max = Math.max(4, Math.ceil(Math.max(0, ...history.map(({ approved }) => approved)) / 4) * 4);
  const total = totalSubmissions;
  let offset = 0;
  const segments = submissionStatuses.map(([, key, color]) => {
    const start = offset;
    if (total) offset += formSummaryCounts[key] / total * 100;
    return `${color} ${start}% ${offset}%`;
  });
  const Container = admin ? "section" : "main";
  return (
    <Container className={styles.main}>
      <header className={styles.header}>
        <div>
          <h1>{admin ? "Admin Dashboard" : "Dashboard"}</h1>
          <p>Quarterly form submissions, training metrics, verification status, and survey results.</p>
        </div>
        <div className={styles.dateFilter}>
          <CalendarDays aria-hidden="true" />
          <select aria-label="Reporting quarter" value={selected} disabled={!quarters.length} onChange={(event) => {
            setResult(null);
            setSelected(event.target.value);
          }}>
            {!quarters.length && <option value="">{quarterStatus.startsWith("Loading") ? "Loading…" : "No quarters"}</option>}
            {quarters.map((quarter) => <option key={quarter.id} value={quarter.id}>{quarterOptionLabel(quarter)}</option>)}
          </select>
        </div>
      </header>
      <nav className={styles.adminActions} aria-label="Dashboard shortcuts">
        {admin && <Link href="/verify"><ClipboardCheck aria-hidden="true" /> Verify submissions</Link>}
        {canSubmit && <Link href="/submissions"><FileText aria-hidden="true" /> Submit documents</Link>}
        <Link href="/reports"><ChartColumn aria-hidden="true" /> Training reports</Link>
      </nav>
      <p role="status" className="mb-4 text-sm text-slate-600">{status}</p>
      {currentSubmissionResult?.error && <p className="workspace-error mb-4" role="alert">{currentSubmissionResult.error}</p>}
      <section className={styles.metrics} aria-label="Key metrics">
        {tiles.map(([label, Icon, key], index) => {
          const [background, color] = tones[index % tones.length];
          const isSubmissionMetric = submissionMetricKeys.has(key);
          const submissionValue = key === "submitted" ? totalSubmissions
            : key === "pending" ? formSummaryCounts.Pending
              : key === "hold" ? formSummaryCounts.Hold
                : key === "approved" ? formSummaryCounts.Accepted
                  : key === "rejected" ? formSummaryCounts.Rejected
                    : null;
          const value = isSubmissionMetric
            ? !selected || currentSubmissionResult?.error ? null : submissionValue
            : report ? valueOf(report.totals, key) : null;
          const tileLoading = isSubmissionMetric ? formSummaryLoading : loading;
          return (
            <article key={key} className={styles.metric} style={{ borderColor: `${color}25` }}>
              <div className={styles.metricIcon} style={{ background, color }}><Icon aria-hidden="true" /></div>
              <div className={styles.metricText}>
                <h2>{label}</h2>
                <div className={styles.metricStat}>{tileLoading ? <Skeleton className="h-7 w-12" /> : <strong>{value === null ? "—" : numbers.format(value)}</strong>}</div>
              </div>
            </article>
          );
        })}
      </section>
      <section className={styles.charts} aria-label="Dashboard charts">
        <article className={styles.chartCard}>
          <header className={styles.chartHeader}><h2><ChartColumn aria-hidden="true" /> Approved trainings by quarter</h2></header>
          {loading ? (
            <div className="mt-4"><LoadingSkeleton variant="lines" rows={5} label="Loading training trend" /></div>
          ) : history.length > 1 ? (
            <div className={styles.lineChart} role="img" aria-label={history.map((item) => `${quarterOptionLabel(item)}: ${item.approved}`).join(", ")}>
              <div className={styles.yAxis} aria-hidden="true">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{max * tick / 4}</span>)}</div>
              <div className={styles.plot} aria-hidden="true">
                <div className={styles.plotGrid}>{history.map((item, i) => <span key={quarterOptionLabel(item)} style={{ left: `${i / (history.length - 1) * 100}%` }} />)}</div>
                <div className={styles.plotCanvas}><TrendChart values={history.map(({ approved }) => approved / max * 100)} color="#0047ab" overview /></div>
                <div className={styles.xAxis}>{history.map((item) => <span key={quarterOptionLabel(item)}>{quarterOptionLabel(item)}</span>)}</div>
              </div>
            </div>
          ) : <p className="mt-4 text-sm text-slate-600">{history.length === 1 ? `${history[0].approved} approved in ${quarterOptionLabel(history[0])}.` : report ? "No trend data available." : "—"}</p>}
        </article>
        <article className={`${styles.chartCard} ${styles.distributionCard}`}>
          <header className={styles.chartHeader}><h2><ChartPie aria-hidden="true" /> Form submission statuses</h2></header>
          <div className={styles.distribution}>
            <div className={styles.donut} style={{ background: total ? `conic-gradient(${segments.join(", ")})` : "#def4fd" }}>
              <div><span>Total</span>{formSummaryLoading ? <Skeleton className="mx-auto h-5 w-9" /> : <strong>{!selected || currentSubmissionResult?.error ? "—" : numbers.format(total)}</strong>}</div>
            </div>
            <ul className={styles.legend}>{submissionStatuses.map(([label, key, color]) => (
              <li key={key}><i aria-hidden="true" style={{ backgroundColor: color }} /><span>{label}</span>{formSummaryLoading ? <Skeleton className="h-3 w-5" /> : <strong>{!selected || currentSubmissionResult?.error ? "—" : numbers.format(formSummaryCounts[key])}</strong>}</li>
            ))}</ul>
          </div>
        </article>
      </section>
    </Container>
  );
}
