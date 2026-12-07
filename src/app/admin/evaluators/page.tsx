import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import { getUser } from "@/lib/flask-api/server";
import EvaluatorWorkspace from "./workspace";

export const metadata: Metadata = { title: "Evaluator Accounts | CAPSU Extension Services" };

export default async function EvaluatorsPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Admin") redirect(dashboardPath(user.role));

  return <EvaluatorWorkspace currentUserId={String(user.id)} />;
}
