import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import EvaluatorDashboard from "./dashboard";

export const metadata: Metadata = {
  title: "Evaluator Dashboard | CAPSU Extension Services",
};

export default async function EvaluatorPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Evaluator") redirect(dashboardPath(user.role));
  return <EvaluatorDashboard />;
}
