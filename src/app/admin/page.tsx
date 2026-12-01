import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import AnalyticsDashboard from "../components/dashboard/analytics-dashboard";

export const metadata: Metadata = {
  title: "Admin Dashboard | CAPSU Extension Services",
};

export default async function AdminDashboardPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Admin") redirect("/");

  return <AnalyticsDashboard admin />;
}
