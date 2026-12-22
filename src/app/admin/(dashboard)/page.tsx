import type { Metadata } from "next";
import AdminDashboardContent from "./content";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export default function AdminDashboardPage() {
  return <AdminDashboardContent />;
}
