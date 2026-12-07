import Link from "next/link";
import AnalyticsDashboard from "../../components/dashboard/analytics-dashboard";

export default function AdminDashboardContent({ loadingShell = false }: { loadingShell?: boolean }) {
  return (
    <>
      <div className="mb-5">
        <Link href="/admin/evaluators" className="btn btn-primary">Accounts and evaluator history</Link>
      </div>
      <AnalyticsDashboard admin loadingShell={loadingShell} />
    </>
  );
}
