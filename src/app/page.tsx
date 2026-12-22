import type { Metadata } from "next";
import { getUser } from "@/lib/flask-api/server";
import AnalyticsDashboard from "./components/dashboard/analytics-dashboard";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await getUser();
  return <AnalyticsDashboard canSubmit={user?.role === "Staff"} />;
}
