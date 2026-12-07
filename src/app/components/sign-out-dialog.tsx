"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";

export default function SignOutDialog({ triggerClassName, avatar, accountPage = false }: {
  triggerClassName: string;
  avatar?: string;
  accountPage?: boolean;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/auth/signout", { method: "POST", redirect: "manual" });
      if (response.type === "opaqueredirect" || response.status === 303) {
        window.location.replace("/login");
        return;
      }
    } catch {
      // Keep the confirmation open so the user can retry.
    }
    setError("Unable to sign out. Please try again.");
    setPending(false);
  }

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="dialog"
        aria-label={avatar ? "Account and sign out" : undefined}
        title={avatar ? "Account and sign out" : undefined}
        onClick={() => dialog.current?.showModal()}
      >
        {avatar ?? <><LogOut aria-hidden="true" className="size-4" /> Sign out</>}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => { if (pending) event.preventDefault(); }}
        onClose={() => setError("")}
        className="workspace-content fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 text-slate-950 shadow-xl backdrop:bg-slate-950/50"
      >
        <div className="mb-4 grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <LogOut aria-hidden="true" className="size-5" />
        </div>
        <h2 id={titleId} className="text-xl font-semibold tracking-tight">Sign out?</h2>
        <p id={descriptionId} className="mt-2 text-sm text-slate-600">Sign in again to return to your workspace.</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <form action="/auth/signout" method="POST" onSubmit={signOut} className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {avatar && !accountPage && !pending && (
            <Link href="/account" className="mr-auto px-1 text-sm font-medium text-blue-700 hover:underline" onClick={() => dialog.current?.close()}>
              My Account
            </Link>
          )}
          <button type="button" className="btn btn-outline" onClick={() => dialog.current?.close()} disabled={pending} autoFocus>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Signing out…" : "Sign out"}</button>
        </form>
      </dialog>
    </>
  );
}
