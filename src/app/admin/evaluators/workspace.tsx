"use client";

import { LoadingSkeleton } from "../../components/loading-skeleton";

import { useEffect, useState, type FormEvent } from "react";
import { api, type User } from "@/lib/flask-api/client";
import PageHeading from "../../components/page-heading";
import PasswordInput from "../../auth/password-input";
import { isStrongPassword, passwordChecks } from "../../auth/password-policy";
import { Check, Circle } from "lucide-react";
import { SUBMISSION_TABLE_LABELS } from "../../submissions/table-labels";

type Evaluator = { id: number | string; first_name: string; last_name: string; email: string };
type Account = Omit<Evaluator, "first_name" | "last_name"> & {
  first_name: string | null;
  last_name: string | null;
  role: User["role"];
  is_enabled: number | boolean;
};
type Decision = {
  id: number;
  evaluator_name: string;
  submission_type: string;
  submission_id: number;
  previous_status: string;
  decision: string;
  remarks: string | null;
  decided_at: string;
};
type DecisionPage = { items: Decision[]; next_before: number | null };

export default function EvaluatorWorkspace() {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [changing, setChanging] = useState(false);
  const [history, setHistory] = useState<DecisionPage>({ items: [], next_before: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordReset, setPasswordReset] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      api<User>("/session", options),
      api<Account[]>("/admin-management/accounts", options),
      api<DecisionPage>("/evaluators/decisions", options),
    ]).then(([user, accounts, decisions]) => {
      setCurrentUserId(String(user.id));
      setAccounts(accounts);
      setHistory(decisions);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Unable to load evaluator accounts.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, []);

  const passwordsMatch = password === confirmation;
  const requirementsMet = passwordChecks.filter(({ passes }) => passes(password)).length;

  async function createEvaluator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setNotice("");
    const enteredPassword = String(data.get("password") ?? "");
    const enteredConfirmation = String(data.get("confirm-password") ?? "");
    setPassword(enteredPassword);
    setConfirmation(enteredConfirmation);
    if (!isStrongPassword(enteredPassword)) {
      form.querySelector<HTMLInputElement>("#password")?.focus();
      return;
    }
    if (enteredPassword !== enteredConfirmation) {
      form.querySelector<HTMLInputElement>("#confirm-password")?.focus();
      return;
    }
    data.delete("confirm-password");
    setSaving(true);
    try {
      const account = await api<Evaluator>("/evaluators", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      form.reset();
      setPassword("");
      setConfirmation("");
      setPasswordReset((current) => current + 1);
      setAccounts((current) => [...current, { ...account, role: "Evaluator", is_enabled: true }]);
      setNotice(`Evaluator account created for ${account.first_name} ${account.last_name}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create evaluator account.");
    } finally {
      setSaving(false);
    }
  }

  async function changeAccountStatus(account: Account) {
    const enabled = !account.is_enabled;
    if (!enabled && !window.confirm(`Disable ${account.email} and sign them out?`)) return;
    setChanging(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<Pick<Account, "id" | "is_enabled">>(
        `/admin-management/accounts/${encodeURIComponent(account.id)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ enabled }),
        },
      );
      setAccounts((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
      setNotice(`Account ${enabled ? "enabled" : "disabled"} for ${account.email}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to change account status.");
    } finally {
      setChanging(false);
    }
  }

  async function loadOlder() {
    if (history.next_before === null) return;
    setLoadingOlder(true);
    setError("");
    try {
      const older = await api<DecisionPage>(`/evaluators/decisions?before=${history.next_before}`);
      setHistory((current) => ({ items: [...current.items, ...older.items], next_before: older.next_before }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load older decisions.");
    } finally {
      setLoadingOlder(false);
    }
  }

  return (
    <div>
      <PageHeading title="Manage accounts" description="Create evaluator accounts, manage sign-in access, and view evaluator decisions." />
      {error && <p className="workspace-error mb-4" role="alert">{error}</p>}
      {notice && <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-emerald-900" role="status">{notice}</p>}
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <form className="workspace-panel space-y-4 p-5" onSubmit={createEvaluator}>
          <h2 className="text-lg font-semibold">Create evaluator</h2>
          <fieldset disabled={saving || loading} className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              First name
              <input name="first_name" autoComplete="off" maxLength={255} required className="input input-bordered w-full" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Last name
              <input name="last_name" autoComplete="off" maxLength={255} required className="input input-bordered w-full" />
            </label>
            <label className="grid gap-1 text-sm font-medium sm:col-span-2">
              Email
              <input name="email" type="email" autoComplete="off" maxLength={254} required className="input input-bordered w-full" />
            </label>
            <div className="grid gap-1 text-sm font-medium sm:col-span-2">
              <label htmlFor="password">Password</label>
              <PasswordInput
                key={passwordReset}
                className="input input-bordered w-full pl-11"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                describedBy="evaluator-password-help"
                onValueChange={setPassword}
                placeholder="Enter a password"
              />
              <ul id="evaluator-password-help" aria-label="Password requirements" className="mt-1 space-y-1 text-xs">
                {passwordChecks.map(({ label, passes }) => {
                  const met = passes(password);
                  const Icon = met ? Check : Circle;
                  return (
                    <li key={label} className={`flex items-center gap-2 ${met ? "text-emerald-700" : "text-slate-600"}`}>
                      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                      <span className="sr-only">{met ? "Met: " : "Not met: "}</span>
                      {label}
                    </li>
                  );
                })}
              </ul>
              <p className="sr-only" aria-live="polite">{requirementsMet} of {passwordChecks.length} password requirements met.</p>
            </div>
            <div className="grid gap-1 text-sm font-medium sm:col-span-2">
              <label htmlFor="confirm-password">Re-enter password</label>
              <PasswordInput
                key={passwordReset}
                name="confirm-password"
                className="input input-bordered w-full pl-11"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                invalid={Boolean(confirmation) && !passwordsMatch}
                describedBy="evaluator-password-confirmation"
                onValueChange={setConfirmation}
                placeholder="Re-enter the password"
                visibilityLabel="password confirmation"
              />
              <p id="evaluator-password-confirmation" aria-live="polite" className={`text-sm ${passwordsMatch ? "text-emerald-700" : "text-red-700"}`}>
                {confirmation && (passwordsMatch ? "Passwords match." : "Passwords do not match.")}
              </p>
            </div>
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={saving || loading}>
            {saving ? "Creating…" : "Create evaluator"}
          </button>
        </form>
        <section className="workspace-panel p-5">
          <h2 className="text-lg font-semibold">User accounts</h2>
          {loading ? <LoadingSkeleton variant="lines" rows={4} label="Loading accounts" /> : (
            <ul className="mt-2 max-h-96 divide-y divide-slate-200 overflow-y-auto">
              {accounts.map((account) => (
                <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{[account.first_name, account.last_name].filter(Boolean).join(" ") || account.email}</p>
                    <p className="break-all text-sm text-slate-600">{account.email}</p>
                    <p className="text-xs text-slate-600">{account.role} · {account.is_enabled ? "Enabled" : "Disabled"}</p>
                  </div>
                  {String(account.id) === currentUserId ? <span className="text-sm text-slate-600">Your account</span> : (
                    <button type="button" className="btn btn-outline btn-sm" disabled={changing} onClick={() => changeAccountStatus(account)}>
                      {account.is_enabled ? "Disable" : "Enable"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="workspace-panel p-5">
        <h2 className="text-lg font-semibold">Decision history</h2>
        {loading ? <LoadingSkeleton variant="table" label="Loading decisions" /> : history.items.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No evaluator decisions recorded yet.</p>
        ) : (
          <>
            <div className="mt-3 overflow-x-auto">
              <table className="table">
                <thead>
                  <tr><th>Evaluator</th><th>Form</th><th>Submission ID</th><th>Previous status</th><th>Decision</th><th>Time</th><th>Remarks</th></tr>
                </thead>
                <tbody>
                  {history.items.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.evaluator_name}</td>
                      <td>{SUBMISSION_TABLE_LABELS.find(({ name }) => name === entry.submission_type)?.label ?? entry.submission_type}</td>
                      <td>{entry.submission_id}</td>
                      <td>{entry.previous_status}</td>
                      <td>{entry.decision}</td>
                      <td className="whitespace-nowrap"><time dateTime={entry.decided_at}>{new Date(entry.decided_at).toLocaleString()}</time></td>
                      <td className="max-w-xs whitespace-pre-wrap break-words">{entry.remarks ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {history.next_before !== null && (
              <button type="button" className="btn btn-outline btn-sm mt-4" disabled={loadingOlder} onClick={loadOlder}>
                {loadingOlder ? "Loading…" : "Load older decisions"}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
