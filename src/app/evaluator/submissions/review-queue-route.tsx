"use client";

import { useSearchParams } from "next/navigation";
import ReviewQueue from "./review-queue";

export default function ReviewQueueRoute() {
  const searchParams = useSearchParams();
  const quarter = searchParams.get("quarter") ?? "";
  return <ReviewQueue key={quarter} initialQuarter={quarter} />;
}
