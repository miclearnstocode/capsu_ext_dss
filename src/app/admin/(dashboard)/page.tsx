import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import AdminDashboardContent from "./content";

export const metadata: Metadata = {
  title: "Admin Dashboard | CAPSU Extension Services",
};

export default async function AdminDashboardPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Admin") redirect(dashboardPath(user.role));

  return <AdminDashboardContent />;
}
