"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  GraduationCap,
  Handshake,
  LayoutList,
  MessagesSquare,
  Presentation,
  Sprout,
  Trophy,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import PageHeading from "../components/page-heading";
import { api } from "@/lib/flask-api/client";
import { SUBMISSION_TABLE_LABELS } from "./table-labels";
import QuarterSelect, { type SubmissionQuarter } from "./quarter-select";
import SubmissionTableWorkspace from "./table-workspace";

type SubmissionTable = { name: string };

const formIcons = {
  extension_programs: LayoutList,
  trainings: Presentation,
  extension_projects: Handshake,
  advisory_services: MessagesSquare,
  faculty_involvement: BriefcaseBusiness,
  extension_publications: FileText,
  seminars_attended: UsersRound,
  awards_recognitions: Trophy,
  student_involvement: GraduationCap,
  adopters_engaged: Sprout,
  viable_demo_projects: ClipboardList,
} satisfies Record<(typeof SUBMISSION_TABLE_LABELS)[number]["name"], LucideIcon>;

export default function SubmissionTableIndex() {
  const [tables, setTables] = useState<SubmissionTable[]>([]);
  const [quarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [quarter, setQuarter] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<SubmissionTable | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const selectedForm = SUBMISSION_TABLE_LABELS.find((table) => table.name === selectedTable?.name);

  useEffect(() => {
    Promise.all([
      api<SubmissionTable[]>("/submission-tables"),
      api<SubmissionQuarter[]>("/submission-quarters"),
    ])
      .then(([availableTables, quarterOptions]) => {
        setTables(availableTables);
        setQuarters(quarterOptions);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Unable to load submission tables.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeading
        title="Submission Forms"
        description="Create and track your submissions. Each form has its own entry form and submission list."
      />
      <label className="mb-4 grid w-full max-w-xs gap-1 text-sm font-medium">
        Reporting quarter
        <QuarterSelect quarters={quarters} value={quarter} onChange={setQuarter} />
      </label>
      {error ? <p className="workspace-error" role="alert">{error}</p> : null}
      {loading ? <LoadingSkeleton variant="cards" rows={8} label="Loading submission forms" /> : (
        <div className="workspace-card-grid">
          {tables.map(({ name }) => {
            const form = SUBMISSION_TABLE_LABELS.find((table) => table.name === name);
            const FormIcon = form ? formIcons[form.name] : FileText;
            return (
              <button
                key={name}
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setSelectedTable({ name });
                  dialog.current?.showModal();
                }}
                className="group flex min-w-0 cursor-pointer flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span className="flex w-full items-start justify-between gap-3" aria-hidden="true">
                  <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-100">
                    <FormIcon size={21} strokeWidth={1.8} />
                  </span>
                  <ArrowUpRight size={18} className="text-slate-500 group-hover:text-blue-700" />
                </span>
                <span>
                  <span className="block text-base font-semibold tracking-tight text-slate-950">{form?.label ?? "Submission form"}</span>
                  {form && <span className="mt-1 block text-sm leading-relaxed text-slate-600">{form.description}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="submission-dialog-title"
        onCancel={(event) => {
          if (event.target === event.currentTarget) event.preventDefault();
        }}
        onClose={(event) => {
          if (event.target === event.currentTarget) setSelectedTable(null);
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-2xl bg-white text-slate-950 shadow-xl backdrop:bg-slate-950/50"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6">
            <h2 id="submission-dialog-title" className="text-lg font-semibold">{selectedForm?.label ?? "Submission form"}</h2>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {selectedTable && (
              <SubmissionTableWorkspace
                key={selectedTable.name}
                table={selectedTable.name}
                reportingPeriod={{ quarters, quarter }}
              />
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
