import Link from "next/link";
import { LayoutDashboard, LogOut, UserRound } from "lucide-react";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import { getUser } from "@/lib/flask-api/server";
import PageHeading from "../components/page-heading";

export default async function Account() {
  const user = await getUser();

  return (
    <div>
      <PageHeading title="My Account" />
      <section className="workspace-panel max-w-xl p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-blue-100 text-blue-700">
            <UserRound aria-hidden="true" className="size-5" />
          </span>
          <h2 className="text-xl font-semibold tracking-tight">You’re signed in</h2>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={dashboardPath(user?.role ?? "Staff")} className="btn btn-primary">
            <LayoutDashboard aria-hidden="true" className="size-4" /> Go to dashboard
          </Link>
          <form action="/auth/signout" method="POST">
            <button type="submit" className="btn btn-outline">
              <LogOut aria-hidden="true" className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
