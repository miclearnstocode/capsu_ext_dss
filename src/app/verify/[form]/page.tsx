import { Suspense } from "react";
import { LoadingSkeleton } from "../../components/loading-skeleton";
import LegacyReviewRoute from "./legacy-review-route";
import { SUBMISSION_TABLE_LABELS } from "../../submissions/table-labels";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUBMISSION_TABLE_LABELS.map(({ name }) => ({ form: name }));
}

export default async function LegacyReviewFormPage({ params }: {
  params: Promise<{ form: string }>;
}) {
  const { form } = await params;
  return (
    <Suspense fallback={<LoadingSkeleton variant="table" rows={7} label="Opening review form" />}>
      <LegacyReviewRoute form={form} />
    </Suspense>
  );
}
