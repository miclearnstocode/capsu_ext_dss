"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ChartColumn, ChartPie, CheckCircle2, ChevronDown, ClipboardCheck, Clock3, FileText, PauseCircle, XCircle } from "lucide-react";
import styles from "../components/dashboard/dashboard.module.css";
import { LoadingSkeleton, Skeleton } from "../components/loading-skeleton";
import { SUBMISSION_TABLE_LABELS } from "../submissions/table-labels";
import { reviewStatuses, submissionTotal, useReviewData, type ReviewStatus } from "./review-data";

const statusStyles = {
  Pending: { color: "#f9a94e", light: "#ffebd7", ink: "#a75209", icon: Clock3 },
  Hold: { color: "#3b82f6", light: "#dce9ff", ink: "#196bfa", icon: PauseCircle },
  Accepted: { color: "#43be77", light: "#ddf7e5", ink: "#147845", icon: CheckCircle2 },
  Rejected: { color: "#9659ee", light: "#ecddfc", ink: "#7631c1", icon: XCircle },
} satisfies Record<ReviewStatus, { color: string; light: string; ink: string; icon: typeof Clock3 }>;

const format = new Intl.NumberFormat("en-US");

export default function EvaluatorDashboard() {
  const [quarter, setQuarter] = useState("");
  const { quarters, forms, error, loading } = useReviewData(quarter);
  const counts = { Pending: 0, Hold: 0, Accepted: 0, Rejected: 0 };
  for (const form of forms) {
    for (const status of reviewStatuses) counts[status] += form.counts[status];
  }

  const total = submissionTotal(counts);
  const ranked = [...forms].sort((a, b) => submissionTotal(b.counts) - submissionTotal(a.counts));
  const max = Math.max(1, ...ranked.map(({ counts: values }) => submissionTotal(values)));
  const quarterQuery = quarter ? `?quarter=${encodeURIComponent(quarter)}` : "";
  const hasData = !loading && !error;
  let angle = 0;
  const slices = reviewStatuses.filter((status) => counts[status] > 0).map((status) => {
    const start = angle;
    angle += counts[status] / total * 360;
    return `${statusStyles[status].color} ${start}deg ${angle}deg`;
  });

  return (
    <section className={styles.main}>
      <header className={styles.header}>
        <div>
          <h1>Evaluator Dashboard</h1>
          <p>Staff submissions and verification status by reporting quarter.</p>
        </div>
        <div className={styles.dateFilter}>
          <CalendarDays aria-hidden="true" />
          <select aria-label="Reporting quarter" value={quarter} onChange={(event) => setQuarter(event.target.value)}>
            <option value="">All quarters</option>
            {quarters.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            <option value="unassigned">Unassigned</option>
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
      </header>
      <nav className={styles.adminActions} aria-label="Dashboard shortcuts">
        <Link href={`/evaluator/submissions${quarterQuery}`}><ClipboardCheck aria-hidden="true" /> Open Submissions</Link>
        <Link href="/verify"><FileText aria-hidden="true" /> Review Submissions</Link>
      </nav>

      {error && <p className="workspace-error mb-4" role="alert">{error}</p>}
      {loading && <p className="sr-only" role="status">Loading evaluator dashboard…</p>}
      <section aria-label="Submission totals" className={`${styles.metrics} ${styles.statusMetrics}`}>
        {reviewStatuses.map((status) => {
          const { icon: Icon, light, ink } = statusStyles[status];
          return (
            <article key={status} className={styles.metric} style={{ borderColor: `${ink}25` }}>
              <div className={styles.metricIcon} style={{ background: light, color: ink }}>
                <Icon aria-hidden="true" />
              </div>
              <div className={styles.metricText}>
                <h2>{status === "Hold" ? "On hold" : status}</h2>
                <div className={styles.metricStat}>
                  {loading ? <Skeleton className="h-5 w-9" /> : <strong>{hasData ? format.format(counts[status]) : "—"}</strong>}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className={styles.charts} aria-label="Dashboard charts">
        <article className={styles.chartCard} aria-labelledby="form-volume-heading">
          <header className={styles.chartHeader}>
            <h2 id="form-volume-heading"><ChartColumn aria-hidden="true" /> Submissions by form</h2>
          </header>
          {hasData && ranked.length === 0 && <p className="mt-4 text-sm text-slate-600">No staff submissions for this quarter.</p>}
          {loading && (
            <div className="mt-4"><LoadingSkeleton variant="lines" rows={5} label="Loading form totals" /></div>
          )}
          {ranked.length > 0 && (
            <ul className="mt-2 space-y-1">
              {ranked.map(({ form, counts: values }) => {
                const label = SUBMISSION_TABLE_LABELS.find(({ name }) => name === form)?.label ?? form;
                return (
                  <li key={form}>
                    <Link href={`/evaluator/submissions/${encodeURIComponent(form)}${quarterQuery}`}
                      className="group block rounded-xl p-2 outline-offset-1 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-slate-700 group-hover:text-blue-800">{label}</span>
                        <span className="font-semibold tabular-nums text-slate-900">{format.format(submissionTotal(values))}</span>
                      </div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-[#e7edf9]" role="img"
                        aria-label={reviewStatuses.map((status) => `${status}: ${values[status]}`).join(", ")}>
                        {reviewStatuses.map((status) => values[status] > 0 && (
                          <span key={status} style={{ backgroundColor: statusStyles[status].color, width: `${values[status] / max * 100}%` }} />
                        ))}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        <article className={`${styles.chartCard} ${styles.distributionCard}`} aria-labelledby="decision-mix-heading">
          <header className={styles.chartHeader}>
            <h2 id="decision-mix-heading"><ChartPie aria-hidden="true" /> Decision breakdown</h2>
          </header>
          <div className={styles.distribution}>
            <div className={styles.donut} style={{ background: total ? `conic-gradient(${slices.join(", ")})` : "#e7edf9" }}>
              <div>
                <span>Total</span>
                {loading ? <Skeleton className="mx-auto h-5 w-9" /> : <strong>{hasData ? format.format(total) : "—"}</strong>}
              </div>
            </div>
            <ul className={styles.legend}>
              {reviewStatuses.map((status) => (
                <li key={status}>
                  <i aria-hidden="true" style={{ backgroundColor: statusStyles[status].color }} />
                  <span>{status === "Hold" ? "On hold" : status}</span>
                  {loading ? <Skeleton className="h-5 w-9" /> : <strong>{hasData ? format.format(counts[status]) : "—"}</strong>}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </section>
    </section>
  );
}
