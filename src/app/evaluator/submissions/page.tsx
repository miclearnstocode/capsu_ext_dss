import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingSkeleton } from "../../components/loading-skeleton";
import ReviewQueueRoute from "./review-queue-route";

export const metadata: Metadata = {
  title: "Submissions",
};

export default function EvaluatorSubmissionsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="cards" rows={6} label="Loading forms to review" />}>
      <ReviewQueueRoute />
    </Suspense>
  );
}
