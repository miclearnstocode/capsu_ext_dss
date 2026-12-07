"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/flask-api/client";
import { quarterOptionLabel, type QuarterOption } from "@/lib/flask-api/reports";
import type { SubmissionQuarter } from "../submissions/quarter-select";

export const reviewStatuses = ["Pending", "Hold", "Accepted", "Rejected"] as const;
export type ReviewStatus = (typeof reviewStatuses)[number];
export type FormSummary = { form: string; counts: Record<ReviewStatus, number> };
type QueueData = { quarters: QuarterOption[]; forms: FormSummary[] };

export function submissionTotal(counts: FormSummary["counts"]) {
  return reviewStatuses.reduce((total, status) => total + counts[status], 0);
}

export function useReviewData(quarter: string) {
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [result, setResult] = useState<{ quarter: string; forms: FormSummary[]; error: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<QueueData>(`/submissions/review-queue?quarter=${encodeURIComponent(quarter)}`, { signal: controller.signal })
      .then(({ quarters: options, forms }) => {
        if (controller.signal.aborted) return;
        setQuarters(options.map((item) => ({ id: item.id, label: quarterOptionLabel(item) })));
        setResult({ quarter, forms, error: "" });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ quarter, forms: [], error: cause instanceof Error ? cause.message : "Unable to load submissions." });
      });
    return () => controller.abort();
  }, [quarter]);

  const current = result?.quarter === quarter ? result : null;
  return { quarters, forms: current?.forms ?? [], error: current?.error ?? "", loading: !current };
}
