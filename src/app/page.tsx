import type { Metadata } from "next";
import AnalyticsDashboard from "./components/dashboard/analytics-dashboard";

export const metadata: Metadata = {
  title: "Dashboard | CAPSU Extension Services",
};

export default function DashboardPage() {
  return <AnalyticsDashboard />;
}
