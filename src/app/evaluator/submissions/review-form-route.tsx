"use client";

import { useSearchParams } from "next/navigation";
import ReviewWorkspace from "../../submissions/review-workspace";

export default function ReviewFormRoute({ form }: { form: string }) {
  const searchParams = useSearchParams();
  const quarter = searchParams.get("quarter") ?? "";
  return <ReviewWorkspace key={`${form}:${quarter}`} form={form} initialQuarter={quarter} />;
}
