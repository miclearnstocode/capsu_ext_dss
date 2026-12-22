"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoadingSkeleton } from "../../components/loading-skeleton";

export default function LegacyReviewRoute({ form }: { form: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const quarter = searchParams.get("quarter");
  const destination = `/evaluator/submissions/${encodeURIComponent(form)}${quarter ? `?quarter=${encodeURIComponent(quarter)}` : ""}`;

  useEffect(() => {
    router.replace(destination);
  }, [destination, router]);

  return <LoadingSkeleton variant="table" rows={7} label="Opening review form" />;
}
