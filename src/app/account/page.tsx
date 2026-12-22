"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, UserRound } from "lucide-react";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import { api, type User } from "@/lib/flask-api/client";
import PageHeading from "../components/page-heading";
import SignOutDialog from "../components/sign-out-dialog";
import { startGoogle } from "../auth/google/actions";

export default function Account() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [googleConnected, setGoogleConnected] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setError(params.get("error") ?? "");
    setGoogleConnected(params.get("google") === "connected");
    api<User>("/session")
      .then(setUser)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load account details."))
      .finally(() => setLoading(false));
  }, []);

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
        {error && <p className="workspace-error mt-4" role="alert">{error}</p>}
        {googleConnected && <p className="mt-4 text-sm text-emerald-800" role="status">Google account connected.</p>}
        {loading ? <p className="mt-4 text-sm text-slate-600" role="status">Loading account…</p> : user && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href={dashboardPath(user.role)} className="btn btn-primary">
              <LayoutDashboard aria-hidden="true" className="size-4" /> Go to dashboard
            </Link>
            <SignOutDialog triggerClassName="btn btn-outline" />
            {!user.google_connected && !googleConnected && (
              <form action={startGoogle.bind(null, "link")}>
                <button type="submit" className="btn btn-outline">Connect Google account</button>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
