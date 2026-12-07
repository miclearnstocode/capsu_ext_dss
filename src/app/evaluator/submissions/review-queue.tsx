"use client";

import { LoadingSkeleton } from "../../components/loading-skeleton";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ClipboardList } from "lucide-react";
import PageHeading from "../../components/page-heading";
import QuarterSelect from "../../submissions/quarter-select";
import { SUBMISSION_TABLE_LABELS } from "../../submissions/table-labels";

import { reviewStatuses, submissionTotal, useReviewData } from "../review-data";

export default function ReviewQueue({ initialQuarter = "" }: { initialQuarter?: string }) {
  const [quarter, setQuarter] = useState(initialQuarter);
  const { quarters, forms: availableForms, loading, error } = useReviewData(quarter);
  const forms = [...availableForms].sort((a, b) =>
    (b.counts.Pending + b.counts.Hold) - (a.counts.Pending + a.counts.Hold)
  );

  return (
    <div>
      <PageHeading title="Submissions" description="Open a form to review its staff submissions." />
      <label className="mb-5 grid w-full max-w-xs gap-1 text-sm font-medium">
        Quarter
        <QuarterSelect
          quarters={quarters}
          value={quarter}
          onChange={setQuarter}
          includeUnassigned
        />
      </label>
      {error ? <p className="workspace-error" role="alert">{error}</p> : loading ? (
        <LoadingSkeleton variant="cards" rows={6} label="Loading forms to review" />
      ) : forms.length === 0 ? (
        <p className="text-sm text-slate-600">No staff submissions for this quarter.</p>
      ) : (
        <div className="workspace-card-grid">
          {forms.map(({ form, counts }) => {
            const label = SUBMISSION_TABLE_LABELS.find(({ name }) => name === form)?.label ?? form;
            const total = submissionTotal(counts);
            const href = `/evaluator/submissions/${encodeURIComponent(form)}${quarter ? `?quarter=${encodeURIComponent(quarter)}` : ""}`;
            return (
              <Link
                key={form}
                href={href}
                className="workspace-panel group flex min-w-0 flex-col gap-3 p-4 transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span aria-hidden="true" className="flex items-center justify-between text-blue-700">
                  <ClipboardList size={22} />
                  <ArrowUpRight size={18} />
                </span>
                <div>
                  <h2 className="font-semibold">{label}</h2>
                  <p className="text-sm text-slate-600">{total} {total === 1 ? "submission" : "submissions"}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  {reviewStatuses.map((status) => (
                    <div key={status} className="flex items-center justify-between gap-2">
                      <dt className="text-slate-600">{status}</dt>
                      <dd className="font-semibold tabular-nums">{counts[status]}</dd>
                    </div>
                  ))}
                </dl>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
