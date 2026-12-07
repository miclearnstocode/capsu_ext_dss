import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import ReviewQueue from "./review-queue";

export const metadata: Metadata = {
  title: "Submissions | CAPSU Extension Services",
};

export default async function EvaluatorSubmissionsPage({ searchParams }: { searchParams: Promise<{ quarter?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Evaluator") redirect(dashboardPath(user.role));

  const { quarter } = await searchParams;
  return <ReviewQueue key={quarter ?? ""} initialQuarter={quarter} />;
}
