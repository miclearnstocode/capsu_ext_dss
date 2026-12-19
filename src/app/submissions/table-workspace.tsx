"use client";

import { LoadingSkeleton } from "../components/loading-skeleton";

import { Check, ChevronDown, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import PageHeading from "../components/page-heading";
import { api, type User } from "@/lib/flask-api/client";
import { friendlyLabel, SUBMISSION_TABLE_LABELS } from "./table-labels";
import SubmissionAttachmentLinks, { AttachmentPreviewButton, hasSubmissionAttachments, submissionAttachmentItems, type SubmissionRecord } from "./submission-attachments";
import SubmissionTextCell from "./submission-text-cell";
import QuarterSelect, { quarterLabel, type SubmissionQuarter } from "./quarter-select";

type Field = {
  name: string;
  kind: "text" | "textarea" | "date" | "url" | "integer" | "decimal" | "checkbox" | "select" | "file";
  required: boolean;
  nullable: boolean;
  max_length?: number;
  choices?: string[];
  default?: string | number | boolean;
  precision?: number;
  scale?: number;
};

type SubmissionTable = { name: string; fields: Field[] };
type Submission = SubmissionRecord;
type PendingAttachment = { file: File; documentType?: string };

const EMPTY_VALUE = "";
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const ADVISORY_SUPPORT_TYPES = [
  "TNA/Request",
  "Program",
  "Pictures",
  "Certificate",
  "Attendance Sheet",
  "Evaluation",
  "Other",
];
const EXTENSION_PROGRAM_ATTACHMENT_TYPES = ["MOA", "Board Resolution"];
const TRAINING_SUPPORT_TYPES = [
  "TNA/FGD/Brainstorming Request",
  "Program",
  "Pictures",
  "Certificate",
  "Attendance Sheet",
  "Evaluation",
];

function submissionFields(table: string, fields: Field[]) {
  const hasProgramStatus = table === "extension_programs" || table === "extension_projects";
  return fields
    .filter(({ name }) => name !== "drive_id" && name !== "drive_view_url" &&
      !(["adopters_engaged", "student_involvement", "viable_demo_projects"].includes(table) && name === "attachment") &&
      !(["advisory_services", "trainings"].includes(table) && name === "support_docs"))
    .map((field): Field => {
      if (table === "adopters_engaged" && field.name === "is_profitable_enterprise") {
        return { ...field, kind: "text", max_length: 255, default: "" };
      }
      return hasProgramStatus && field.name === "status" && field.kind !== "select"
        ? { ...field, kind: "select", choices: ["New", "Ongoing", "Completed"] }
        : field;
    });
}

function initialValues(fields: Field[]) {
  return Object.fromEntries(fields.map((field) => [
    field.name,
    field.default === undefined ? EMPTY_VALUE : field.default,
  ]));
}

function tableLabel(name: string) {
  return SUBMISSION_TABLE_LABELS.find((table) => table.name === name)?.label ?? name;
}

function submissionFieldLabel(table: string, field: string) {
  const labels: Record<string, string> = table === "adopters_engaged" ? {
    adopter_name: "Name of Adopter",
    training_name: "Name of Training",
    training_date: "Date",
    is_profitable_enterprise: "Profitable Enterprise",
    net_income: "Net Income",
  } : table === "viable_demo_projects" ? {
    demo_project_name: "Name of Demo project",
    annual_roi: "Annual ROI",
    irr: "Internal Rate of Return",
  } : table === "advisory_services" ? {
    title: "Title/Type of Consultancy/Advisory Services Rendered",
    venue: "Place/Venue",
    service_date: "Date",
    clients_served: "No. of clients served with technical advice",
    clients_surveyed: "No. of surveyed clients served with technical advice",
    advisory_rating_1: "1",
    advisory_rating_2: "2",
    advisory_rating_3: "3",
    advisory_rating_4: "4",
    advisory_rating_5: "5",
    timeliness_rating_1: "1",
    timeliness_rating_2: "2",
    timeliness_rating_3: "3",
    timeliness_rating_4: "4",
    timeliness_rating_5: "5",
    remarks: "Remarks",
  } : table === "awards_recognitions" ? {
    presenter_name: "Name of Presenter",
    authors: "Authors",
    event_title: "Title of Event",
    awarding_body: "Awarding Body/Agency",
    award_date: "Date",
    place: "Place",
    award_title: "Title of Award/Recognition",
    scope: "Local/Regional/National/International",
    support_link: "Link to Support (post or any links)",
  } : table === "extension_programs" ? {
    program_name: "Name of Program",
    description: "Description of your Extension Program",
    date_ended: "Date if program has ended",
  } : table === "extension_projects" ? {
    mandated_priority_program: "Mandated/Priority Programs/Academic Program",
    project_name: "Name of Extension Program/Project",
    partner_agencies: "Name of Partner Agencies involved in the Program/Projects (LGU, Community, Industry, SMEs, NGOs)",
    scope: "Is it International, National, Regional, Local?",
    start_date: "Start Date",
    date_ended: "Date if Project has Ended",
  } : table === "extension_publications" ? {
    title: "Title",
    authors: "Author(s) (COMPLETE NAME, last name, Given name, M.I.)",
    is_utilized: "Utilized",
    is_published: "Published",
    date_published: "Date Published",
  } : table === "seminars_attended" ? {
    title: "Title of Training/Seminar",
    training_type: "Type of Training/Seminar",
    participants: "Name of Participants",
    date_attended: "Date",
    place: "Place",
  } : table === "student_involvement" ? {
    student_name: "Name of Students",
    department: "Department",
    expertise_skill: "Expertise/ Skill",
    extension_hours: "No. of Hours Devoted to Extension",
  } : table === "trainings" ? {
    title: "Title of Training Conducted",
    venue: "Place/Venue",
    date_from: "Date From (MM/DD/YYYY)",
    date_to: "Date To (MM/DD/YYYY)",
    duration: "Duration",
    persons_trained: "No. of persons trained",
    persons_trained_weighted: "No. of persons trained WEIGHTED by length of training (see legend for weights; indicate formula)",
    weight_persons_trained: "No. of persons trained WEIGHTED by length of training (see legend for weights; indicate formula)",
    trainees_surveyed: "No. of trainees surveyed",
    course_rating_1: "1",
    course_rating_2: "2",
    course_rating_3: "3 Good",
    course_rating_4: "4 Better",
    course_rating_5: "5 Best",
    timeliness_rating_1: "1",
    timeliness_rating_2: "2",
    timeliness_rating_3: "3 Good",
    timeliness_rating_4: "4 Better",
    timeliness_rating_5: "5 Best",
    remarks: "REMARKS",
  } : table === "faculty_involvement" ? {
    faculty_name: "Name of Faculty",
    department: "Department",
    competency: "Competency/ies/Expertise/ Skill (Please enumerate)",
    competency_area_level: "Area and Level of competency-ies",
    extension_hours: "No. of Hours Devoted to Extension",
  } : {};
  return labels[field] ?? friendlyLabel(field);
}

export default function SubmissionTableWorkspace({ table, reportingPeriod }: {
  table: string;
  reportingPeriod?: { quarters: SubmissionQuarter[]; quarter: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitMessageId = useId();
  const [definition, setDefinition] = useState<SubmissionTable | null>(null);
  const [rows, setRows] = useState<Submission[]>([]);
  const [standaloneQuarters, setQuarters] = useState<SubmissionQuarter[]>([]);
  const [standaloneQuarterFilter, setQuarterFilter] = useState("");
  const quarters = reportingPeriod?.quarters ?? standaloneQuarters;
  const quarterFilter = reportingPeriod?.quarter ?? standaloneQuarterFilter;
  const [user, setUser] = useState<User | null>(null);
  const [values, setValues] = useState<Record<string, string | number | boolean>>({});
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [replacements, setReplacements] = useState<Record<string, PendingAttachment>>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [endDateEdit, setEndDateEdit] = useState<{ id: number; value: string } | null>(null);
  const [endDateError, setEndDateError] = useState("");
  const needsQuarter = reportingPeriod ? reportingPeriod.quarter === "" && editingId === null : !values.quarter_id;
  const submitBlocked = quarters.length === 0 && (!reportingPeriod || editingId === null)
    ? "No reporting quarters are configured. Ask an administrator to add one before submitting."
    : needsQuarter
      ? reportingPeriod
        ? "Close this form and select a reporting quarter on the Submission Forms page to enable Create submission."
        : "Select a reporting quarter in this form before saving."
      : "";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [showRequired, setShowRequired] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const [tables, currentUser, submissions, quarterOptions] = await Promise.all([
      api<SubmissionTable[]>("/submission-tables"),
      api<User>("/session"),
      api<Submission[]>(`/submissions/${encodeURIComponent(table)}`),
      reportingPeriod ? null : api<SubmissionQuarter[]>("/submission-quarters"),
    ]);
    const selected = tables.find((candidate) => candidate.name === table);
    if (!selected) throw new Error("Unknown submission table.");
    setDefinition(selected);
    setValues(initialValues(submissionFields(selected.name, selected.fields)));
    setUser(currentUser);
    setRows(submissions);
    if (quarterOptions) setQuarters(quarterOptions);
  }, [table, reportingPeriod]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    refresh()
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load submissions.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refresh]);

  const fields = useMemo(() => definition ? submissionFields(definition.name, definition.fields) : [], [definition]);
  const attachmentDocumentTypes = table === "advisory_services" ? ADVISORY_SUPPORT_TYPES
    : table === "extension_programs" ? EXTENSION_PROGRAM_ATTACHMENT_TYPES
      : table === "trainings" ? TRAINING_SUPPORT_TYPES
      : [];
  const missingFields = fields.filter(({ name, required }) =>
    required && name !== "quarter_id" && !String(values[name] ?? "").trim()
  );
  const incompleteNewSubmission = editingId === null && missingFields.length > 0;
  const showMissingFields = incompleteNewSubmission || (showRequired && missingFields.length > 0);
  const submitDescription = [
    showMissingFields && `${submitMessageId}-required`,
    (submitBlocked || saveError) && submitMessageId,
  ].filter(Boolean).join(" ") || undefined;
  const visibleRows = quarterFilter ? rows.filter((row) => String(row.quarter_id) === quarterFilter) : rows;
  const columns = Object.keys(rows[0] ?? {}).filter((column) =>
    !["drive_id", "drive_view_url", "attachments"].includes(column) &&
    !(["advisory_services", "trainings"].includes(table) && column === "support_docs")
  );
  const hasAttachmentColumn = fields.some((field) => field.kind === "file") &&
    (table !== "awards_recognitions" || rows.some(hasSubmissionAttachments));
  const editingSubmission = rows.find((row) => Number(row.submission_id) === editingId);
  const statusChoices = fields.find(({ name }) => name === "status")?.choices;
  const savedStatus = editingSubmission?.status;
  const unchangedLegacyStatus = typeof savedStatus === "string" && savedStatus !== "" &&
    values.status === savedStatus && statusChoices && !statusChoices.includes(savedStatus);
  const savedAttachments = editingSubmission && editingId !== null
    ? submissionAttachmentItems(table, editingId, editingSubmission)
    : [];

  function setField(name: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function stageUploads(files: PendingAttachment[], changed: Record<string, PendingAttachment>) {
    const pending = [...files, ...Object.values(changed)];
    if (table !== "extension_publications" && pending.some(({ file }) => !/\.pdf$/i.test(file.name))) {
      setError("Choose PDF files only.");
      return;
    }
    if (pending.reduce((sum, { file }) => sum + file.size, 0) > MAX_ATTACHMENT_BYTES) {
      setError("Selected PDFs must be 20 MB or smaller in total.");
      return;
    }
    setAttachments(files);
    setReplacements(changed);
    setError("");
  }

  function beginEdit(row: Submission) {
    setShowRequired(false);
    setSaveError("");
    setEndDateEdit(null);
    setEndDateError("");
    const next = initialValues(fields);
    for (const field of fields) {
      const value = row[field.name];
      next[field.name] = value === null || value === undefined || Array.isArray(value) ? EMPTY_VALUE : value;
    }
    setEditingId(Number(row.submission_id));
    setValues(next);
    setAttachments([]);
    setReplacements({});
    setNotice("");
    setError("");
    if (reportingPeriod) {
      formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function cancelEdit() {
    setShowRequired(false);
    setSaveError("");
    setEditingId(null);
    setValues(initialValues(fields));
    setAttachments([]);
    setReplacements({});
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || saving || submitBlocked) return;
    const form = event.currentTarget;
    setSaveError("");
    setNotice("");
    if (missingFields.length) {
      setShowRequired(true);
      const first = form.elements.namedItem(missingFields[0].name);
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    if (!form.reportValidity()) return;

    setSaving(true);
    setError("");
    try {
      const path = `/submissions/${encodeURIComponent(table)}${editingId === null ? "" : `/${editingId}`}`;
      const body = new FormData();
      for (const [name, value] of Object.entries(values)) {
        if (name === "attachment" || (name === "status" && unchangedLegacyStatus) || (name === "quarter_id" && editingId !== null && value === EMPTY_VALUE)) continue;
        const text = String(value);
        body.append(name, name === "authors"
          ? text.split("\n").map((author) => author.trim()).filter(Boolean).join("\n")
          : text);
      }
      if (reportingPeriod && editingId === null) body.set("quarter_id", reportingPeriod.quarter);
      attachments.forEach(({ file, documentType }, index) => {
        body.append("attachment", file);
        if (attachmentDocumentTypes.length) body.append(`attachment_document_type_${index}`, documentType ?? "");
      });
      for (const [id, { file, documentType }] of Object.entries(replacements)) {
        body.append(`replace_attachment_${id}`, file);
        if (attachmentDocumentTypes.length) body.append(`replace_attachment_document_type_${id}`, documentType ?? "");
      }
      await api(path, {
        method: editingId === null ? "POST" : "PATCH",
        body,
      });
      if (!reportingPeriod) setQuarterFilter((current) => current ? String(values.quarter_id) : current);
      form.reset();
      setShowRequired(false);
      setValues(initialValues(fields));
      setEditingId(null);
      setAttachments([]);
      setReplacements({});
      setNotice(editingId === null ? "Submission created." : "Submission updated.");
      try {
        await refresh();
      } catch {
        setSaveError("Submission saved. Refresh the page to update the list.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to save submission.";
      setSaveError(`Submission was not saved. ${message}`);
    } finally {
      setSaving(false);
    }
  }

  async function updateEndDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endDateEdit || saving) return;
    const { id, value } = endDateEdit;
    const date = value || null;
    setSaving(true);
    setEndDateError("");
    setNotice("");
    try {
      await api(`/submissions/${encodeURIComponent(table)}/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date_ended: date }),
      });
      setRows((current) => current.map((row) =>
        Number(row.submission_id) === id ? { ...row, date_ended: date } : row
      ));
      setEndDateEdit(null);
      setNotice("End date updated.");
    } catch (cause) {
      setEndDateError(cause instanceof Error ? cause.message : "Unable to update the end date.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(submissionId: number) {
    if (!window.confirm(`Delete Pending submission ${submissionId}?`)) return;
    setError("");
    setNotice("");
    try {
      await api(`/submissions/${encodeURIComponent(table)}/${submissionId}`, { method: "DELETE" });
      await refresh();
      setNotice("Submission deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete submission.");
    }
  }

  return (
    <div>
      {!reportingPeriod && (
        <>
          <div className="mb-3">
            <Link href="/submissions" className="text-sm font-semibold text-blue-800 underline-offset-4 hover:underline">
              All submission tables
            </Link>
          </div>
          <PageHeading
            title={tableLabel(table)}
            description="Create a submission and review its status in the list below."
          />
        </>
      )}
      {error ? <p className="workspace-error mb-4" role="alert">{error}</p> : null}
      {notice ? <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p> : null}

      {loading ? <LoadingSkeleton variant="form" rows={6} label="Loading submission form" /> : (
        <>
          {user?.role === "Staff" && definition ? (
            <form ref={formRef} onSubmit={submit} noValidate className="workspace-panel mb-6 space-y-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold">{editingId === null ? "New submission" : `Edit submission ${editingId}`}</h2>
              {reportingPeriod && !needsQuarter && (
                <p className="text-sm text-slate-600">
                  Reporting quarter: {quarterLabel(quarters, Number(editingId === null ? reportingPeriod.quarter : values.quarter_id))}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {(() => {
                  const renderField = (field: Field) => {
                  if (reportingPeriod && field.name === "quarter_id") return null;
                  const value = values[field.name] ?? EMPTY_VALUE;
                  if (field.kind === "file") {
                    if (table === "awards_recognitions") {
                      return savedAttachments.length > 0 ? (
                        <div key={field.name} className="space-y-2 sm:col-span-2">
                          <p className="text-sm font-medium text-slate-800">Previously uploaded support PDFs</p>
                          <ul className="grid gap-1 text-sm">
                            {savedAttachments.map((item) => (
                              <li key={item.key}><AttachmentPreviewButton item={item} /></li>
                            ))}
                          </ul>
                        </div>
                      ) : null;
                    }
                    return (
                      <div key={field.name} className="space-y-2 sm:col-span-2">
                        <label className="block text-sm font-medium text-slate-800">
                          <span className="mb-1.5 block">
                            {table === "trainings" ? "Support Docs"
                                : table === "seminars_attended" || table === "student_involvement" ? "Attachments"
                                : table === "extension_publications" ? "Supporting attachments"
                                : table === "advisory_services" ? "Support Docs"
                              : table === "extension_programs" ? "MOA and Board Resolution"
                                  : table === "extension_projects" ? "MOA PDF attachments"
                                    : table === "faculty_involvement" ? "Attachments"
                                : "Add supporting PDFs"}
                          </span>
                          <input
                            name="attachment"
                            type="file"
                            multiple
                            accept={table === "extension_publications" ? undefined : ".pdf,application/pdf"}
                            disabled={saving}
                            onChange={(event) => {
                              const selected = Array.from(event.currentTarget.files ?? []);
                              event.currentTarget.value = "";
                              if (selected.length) {
                                stageUploads([
                                  ...attachments,
                                  ...selected.map((file) => ({
                                    file,
                                    documentType: attachmentDocumentTypes.length ? "" : undefined,
                                  })),
                                ], replacements);
                              }
                            }}
                            className="file-input file-input-bordered w-full"
                          />
                        </label>
                        <p className="text-xs text-slate-500">
                          {table === "trainings"
                            ? "Choose a document type for each PDF. You can add multiple attachments, up to 20 MB in total per save."
                            : table === "extension_publications"
                            ? "PDF, image, or other file types accepted. You can add multiple attachments, up to 20 MB in total per save."
                            : table === "seminars_attended"
                              ? "PDF only. You can add multiple attachments, up to 20 MB in total per save."
                            : `${attachmentDocumentTypes.length ? "Choose a document type for each PDF. " : ""}PDF only. You can add more than one file, up to 20 MB in total per save.`}
                        </p>
                        {attachments.length > 0 && (
                          <ul className="grid gap-1 text-sm">
                            {attachments.map(({ file, documentType }, index) => (
                              <li key={index} className="flex flex-wrap items-center gap-2">
                                <span className="[overflow-wrap:anywhere]">{file.name}</span>
                                {attachmentDocumentTypes.length > 0 && (
                                  <label className="flex items-center gap-2">
                                    <span className="sr-only">Document type for {file.name}</span>
                                    <select
                                      required
                                      aria-label={`Document type for ${file.name}`}
                                      value={documentType ?? ""}
                                      disabled={saving}
                                      onChange={(event) => setAttachments((current) => current.map((item, i) =>
                                        i === index ? { ...item, documentType: event.target.value } : item
                                      ))}
                                      className="select select-bordered select-sm"
                                    >
                                      <option value="">Choose document type</option>
                                      {attachmentDocumentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                                    </select>
                                  </label>
                                )}
                                <button type="button" disabled={saving} aria-label={`Remove ${file.name}`}
                                  className="text-blue-700 underline"
                                  onClick={() => setAttachments((current) => current.filter((_, i) => i !== index))}>
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {savedAttachments.length > 0 && (
                          <fieldset className="space-y-2">
                            <legend className="text-sm font-medium text-slate-800">
                              {table === "trainings" || table === "advisory_services" ? "Saved support docs"
                                : table === "extension_programs" ? "Saved MOA and Board Resolution"
                                  : table === "extension_projects" ? "Saved MOA PDFs"
                                  : "Saved attachments"}
                            </legend>
                            <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50">
                              {savedAttachments.map((item) => {
                                const { key, number, name } = item;
                                return (
                                  <li key={key} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                                    <div className="min-w-0 [overflow-wrap:anywhere]">
                                      <span className="mr-2 font-semibold tabular-nums text-slate-700">{number}.</span>
                                      <AttachmentPreviewButton item={item} />
                                      {replacements[key] && (
                                        <p className="mt-1 text-slate-700">Replacement on save: {replacements[key].file.name}</p>
                                      )}
                                      {attachmentDocumentTypes.length > 0 && replacements[key] && (
                                        <label className="mt-2 flex items-center gap-2 text-sm">
                                          <span>Document type</span>
                                          <select
                                            required
                                            aria-label={`Document type for replacement ${name}`}
                                            value={replacements[key].documentType ?? ""}
                                            disabled={saving}
                                            onChange={(event) => stageUploads(attachments, {
                                              ...replacements,
                                              [key]: { ...replacements[key], documentType: event.target.value },
                                            })}
                                            className="select select-bordered select-sm"
                                          >
                                            <option value="">Choose document type</option>
                                            {attachmentDocumentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                                          </select>
                                        </label>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {replacements[key] && (
                                        <button type="button" className="btn btn-xs btn-ghost" disabled={saving}
                                          onClick={() => {
                                            const next = { ...replacements };
                                            delete next[key];
                                            stageUploads(attachments, next);
                                          }}>
                                          Undo
                                        </button>
                                      )}
                                      <label className="btn btn-xs btn-outline cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700">
                                        Replace PDF {number}
                                        <input
                                          type="file"
                                          className="sr-only"
                                          accept={table === "extension_publications" ? undefined : ".pdf,application/pdf"}
                                          disabled={saving}
                                          aria-label={`Replace PDF ${number}: ${name}`}
                                          onChange={(event) => {
                                            const file = event.currentTarget.files?.[0];
                                            event.currentTarget.value = "";
                                            if (file) stageUploads(attachments, {
                                              ...replacements,
                                              [key]: { file, documentType: item.documentType ?? "" },
                                            });
                                          }}
                                        />
                                      </label>
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                            <p className="text-xs text-slate-500">Saving a replacement sends the previous file to Drive Trash if it was uploaded here.</p>
                          </fieldset>
                        )}
                      </div>
                    );
                  }
                  const label = submissionFieldLabel(table, field.name);
                  const missing = showRequired && missingFields.some(({ name }) => name === field.name);
                  const fieldErrorId = `${submitMessageId}-${field.name}`;
                  const fieldErrorProps = {
                    "aria-invalid": missing || undefined,
                    "aria-describedby": missing ? fieldErrorId : undefined,
                  };
                  if (field.name === "authors") {
                    const authors = String(value).split(/\r?\n/);
                    return (
                      <fieldset key={field.name} className={table === "awards_recognitions"
                        ? "min-w-0 space-y-2"
                        : "min-w-0 space-y-2 sm:col-span-2"}>
                        <legend className="mb-1.5 text-sm font-medium text-slate-800">
                          {label}{field.required ? <span aria-hidden="true"> *</span> : null}
                        </legend>
                        {authors.map((author, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Author ${index + 1}`}
                              name={index === 0 ? field.name : undefined}
                              {...(index === 0 ? fieldErrorProps : {})}
                              value={author}
                              required={field.required && index === 0 && !authors.slice(1).some((name) => name.trim())}
                              onChange={(event) => {
                                const next = [...authors];
                                next[index] = event.target.value;
                                setField(field.name, next.join("\n"));
                              }}
                              className="input input-bordered min-w-0 flex-1 aria-invalid:ring-1 aria-invalid:ring-red-600"
                            />
                            {authors.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                aria-label={`Remove author ${index + 1}`}
                                onClick={() => setField(field.name, authors.filter((_, position) => position !== index).join("\n"))}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                        {missing && <p id={fieldErrorId} className="text-sm text-red-700">Enter at least one author.</p>}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setField(field.name, [...authors, ""].join("\n"))}
                        >
                          Add author
                        </button>
                      </fieldset>
                    );
                  }
                  if (field.kind === "checkbox") {
                    return (
                      <label key={field.name} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          name={field.name}
                          checked={value === true || value === 1 || value === "1"}
                          onChange={(event) => setField(field.name, event.target.checked)}
                          className="peer sr-only"
                        />
                        <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded border-2 border-blue-600 bg-white text-transparent peer-checked:bg-blue-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-700">
                          <Check size={14} strokeWidth={3} />
                        </span>
                        {label}
                      </label>
                    );
                  }
                  return (
                    <label key={field.name} className={field.kind === "textarea" ||
                      (table === "adopters_engaged" && field.name === "adopter_name") ||
                      (table === "advisory_services" && field.name === "title") ||
                      (table === "awards_recognitions" && field.name === "support_link") ? "sm:col-span-2" : ""}>
                      <span className="mb-1.5 block text-sm font-medium text-slate-800">
                        {label}{field.required ? <span aria-hidden="true"> *</span> : null}
                      </span>
                      {field.kind === "textarea" ? (
                        <textarea
                          name={field.name}
                          {...fieldErrorProps}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="textarea textarea-bordered min-h-24 w-full aria-invalid:ring-1 aria-invalid:ring-red-600"
                        />
                      ) : field.name === "quarter_id" ? (
                        <QuarterSelect
                          quarters={quarters}
                          required
                          value={String(value)}
                          onChange={(quarter) => setField(field.name, quarter)}
                        />
                      ) : field.kind === "select" ? (
                        <div className="relative">
                          <select
                            name={field.name}
                            {...fieldErrorProps}
                            value={String(value)}
                            required={field.required}
                            onChange={(event) => setField(field.name, event.target.value)}
                            className={field.name === "status"
                              ? "select select-bordered w-full appearance-none bg-none pr-10 aria-invalid:ring-1 aria-invalid:ring-red-600"
                              : "select select-bordered w-full aria-invalid:ring-1 aria-invalid:ring-red-600"}
                          >
                            <option value="">{field.name === "status" ? "Select status" : "Select…"}</option>
                            {field.name === "status" && unchangedLegacyStatus && (
                              <option value={String(value)} disabled>{String(value)} (saved status)</option>
                            )}
                            {(field.choices ?? []).map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                          </select>
                          {field.name === "status" && (
                            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
                          )}
                        </div>
                      ) : (
                        <input
                          name={field.name}
                          {...fieldErrorProps}
                          type={field.kind === "url" ? "text"
                            : field.kind === "integer" || field.kind === "decimal" ? "number" : field.kind}
                          placeholder={field.kind === "url" ? "Paste post or support link" : undefined}
                          step={field.kind === "integer" ? "1" : field.kind === "decimal" ? "any" : undefined}
                          value={String(value)}
                          required={field.required}
                          maxLength={field.max_length}
                          onChange={(event) => setField(field.name, event.target.value)}
                          className="input input-bordered w-full aria-invalid:ring-1 aria-invalid:ring-red-600"
                        />
                      )}
                      {missing && <p id={fieldErrorId} className="mt-1 text-sm text-red-700">{label} is required.</p>}
                    </label>
                  );
                  };
                  const renderAdvisoryRatingGroup = (name: "advisory_rating" | "timeliness_rating", title: string) => (
                    <fieldset key={name} className="min-w-0 space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:col-span-2">
                      <legend className="px-1 text-sm font-semibold text-blue-900">{title}</legend>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                        {fields.filter(({ name: fieldName }) => fieldName.startsWith(`${name}_`)).map(renderField)}
                      </div>
                    </fieldset>
                  );
                  const renderTrainingRatingGroup = (name: "course_rating" | "timeliness_rating", title: string) => (
                    <fieldset key={name} className="min-w-0 space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:col-span-2">
                      <legend className="px-1 text-sm font-semibold text-blue-900">{title}</legend>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                        {fields.filter(({ name: fieldName }) => fieldName.startsWith(`${name}_`)).map(renderField)}
                      </div>
                    </fieldset>
                  );
                  const renderFieldCard = (key: string, title: string, names: string[]) => (
                    <section key={key} className="workspace-panel min-w-0 space-y-4 p-4 sm:col-span-2">
                      <h3 className="text-sm font-semibold text-slate-950">{title}</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {fields.filter(({ name }) => names.includes(name)).map(renderField)}
                      </div>
                    </section>
                  );
                  return fields.map((field) => {
                    if (table === "awards_recognitions") {
                      if (field.name === "presenter_name") {
                        return renderFieldCard("presenter-details", "Presenter information", ["presenter_name", "authors"]);
                      }
                      if (field.name === "event_title") {
                        return renderFieldCard("event-details", "Event details", ["event_title", "awarding_body", "award_date", "place"]);
                      }
                      if (field.name === "award_title") {
                        return renderFieldCard("award-details", "Award details", ["award_title", "scope", "support_link", "attachment"]);
                      }
                      return null;
                    }
                    if (table === "extension_programs") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "program_name") {
                        return renderFieldCard("program-information", "Program information", ["program_name", "description"]);
                      }
                      if (field.name === "date_started") {
                        return renderFieldCard("program-status", "Dates and status", ["date_started", "status", "date_ended"]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("program-documents", "Supporting documents", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "extension_projects") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "mandated_priority_program") {
                        return renderFieldCard("program-and-partners", "Program and partners", [
                          "mandated_priority_program",
                          "project_name",
                          "partner_agencies",
                        ]);
                      }
                      if (field.name === "scope") {
                        return renderFieldCard("project-details", "Project details", [
                          "scope",
                          "start_date",
                          "status",
                          "date_ended",
                        ]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("moa-documents", "MOA attachment", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "extension_publications") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "title") {
                        return renderFieldCard("iec-publication-details", "Publication details", [
                          "title",
                          "authors",
                          "date_published",
                        ]);
                      }
                      if (field.name === "is_utilized") {
                        return renderFieldCard("iec-data", "2025 data only (developed this 2025)", [
                          "is_utilized",
                          "is_published",
                        ]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("iec-attachments", "Supporting attachments", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "trainings") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "title") {
                        return renderFieldCard("training-information", "Training information", [
                          "title",
                          "venue",
                          "date_from",
                          "date_to",
                          "duration",
                          "persons_trained",
                          "trainees_surveyed",
                        ]);
                      }
                      if (field.name === "course_rating_1") {
                        return renderTrainingRatingGroup(
                          "course_rating",
                          "Number of clients who rate the Training Course as",
                        );
                      }
                      if (field.name === "timeliness_rating_1") {
                        return renderTrainingRatingGroup(
                          "timeliness_rating",
                          "Number of clients trained who rate TIMELINESS of service delivery as",
                        );
                      }
                      if (field.name === "remarks") {
                        return renderFieldCard("training-remarks", "Remarks", ["remarks"]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("training-support-docs", "Support Docs", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "seminars_attended") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "title") {
                        return renderFieldCard("seminar-details", "Training & Seminar information", [
                          "title",
                          "training_type",
                          "participants",
                          "date_attended",
                          "place",
                        ]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("seminar-attachments", "Attachments", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "student_involvement") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "student_name") {
                        return renderFieldCard("student-involvement", "Student Involvement", [
                          "student_name",
                          "department",
                          "expertise_skill",
                          "extension_hours",
                        ]);
                      }
                      return null;
                    }
                    if (table === "faculty_involvement") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "faculty_name") {
                        return renderFieldCard("faculty-involvement", "Percentage of Faculty Involvement", [
                          "faculty_name",
                          "department",
                          "competency",
                          "competency_area_level",
                          "extension_hours",
                        ]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("faculty-attachments", "Attachments", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "extension_publications") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "title") {
                        return renderFieldCard("publication-details", "Publication details", [
                          "title",
                          "authors",
                          "date_published",
                        ]);
                      }
                      if (field.name === "is_utilized") {
                        return renderFieldCard("publication-year-data", "2025 data only (developed this 2025)", [
                          "is_utilized",
                          "is_published",
                        ]);
                      }
                      if (field.name === "attachment") {
                        return renderFieldCard("publication-attachments", "Supporting attachments", ["attachment"]);
                      }
                      return null;
                    }
                    if (table === "viable_demo_projects") {
                      if (field.name === "quarter_id") return renderField(field);
                      if (field.name === "demo_project_name") {
                        return renderFieldCard("viable-demo-project", "Viable Demo Project", [
                          "demo_project_name",
                          "annual_roi",
                          "irr",
                        ]);
                      }
                      return null;
                    }
                    if (table === "advisory_services" && field.name === "advisory_rating_1") {
                      return renderAdvisoryRatingGroup("advisory_rating", "Advisory rating — number of clients by rating");
                    }
                    if (table === "advisory_services" && field.name.startsWith("advisory_rating_")) return null;
                    if (table === "advisory_services" && field.name === "timeliness_rating_1") {
                      return renderAdvisoryRatingGroup("timeliness_rating", "Timeliness rating — number of clients by rating");
                    }
                    if (table === "advisory_services" && field.name.startsWith("timeliness_rating_")) return null;
                    if (table !== "adopters_engaged" || field.name !== "training_name") {
                      return field.name === "training_date" && table === "adopters_engaged" ? null : renderField(field);
                    }
                    const trainingDate = fields.find(({ name }) => name === "training_date");
                    return (
                      <fieldset key="training-attended" className="min-w-0 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:col-span-2 sm:p-5">
                        <legend className="px-1 text-sm font-semibold text-blue-900">Training Attended</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {renderField(field)}
                          {trainingDate && renderField(trainingDate)}
                        </div>
                      </fieldset>
                    );
                  });
                })()}
              </div>
              {showMissingFields && (
                <div id={`${submitMessageId}-required`} role={showRequired ? "alert" : "status"}
                  className={showRequired ? "workspace-error" : "rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700"}>
                  <p className="font-semibold">Complete the required fields before saving.</p>
                  <ul className="mt-1 list-disc pl-5">
                    {missingFields.map(({ name }) => <li key={name}>{submissionFieldLabel(table, name)}</li>)}
                  </ul>
                </div>
              )}
              {(submitBlocked || saveError) && (
                <p id={submitMessageId} role={saveError ? "alert" : "status"} className="workspace-error text-sm">
                  {submitBlocked || saveError}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn btn-primary" disabled={saving || Boolean(submitBlocked) || incompleteNewSubmission}
                  aria-describedby={submitDescription}>
                  {saving ? "Saving…" : editingId === null ? "Create submission" : "Save changes"}
                </button>
                {editingId !== null ? (
                  <button type="button" className="btn btn-ghost" onClick={cancelEdit} disabled={saving}>
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}

          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <ClipboardList aria-hidden="true" size={20} strokeWidth={1.8} />
                </span>
                <h2 className="text-lg font-semibold tracking-tight text-slate-950">Submissions</h2>
              </div>
              {!reportingPeriod && (
                <label className="grid gap-1 text-sm font-medium">
                  Filter by quarter
                  <QuarterSelect quarters={quarters} value={quarterFilter} onChange={setQuarterFilter} />
                </label>
              )}
              <span className="workspace-chip">{visibleRows.length} {visibleRows.length === 1 ? "submission" : "submissions"}</span>
            </header>
            {visibleRows.length === 0 ? (
              <p className="border-t border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
                {quarterFilter ? "No submissions for this quarter." : "No submissions in this table yet."}
              </p>
            ) : (
              <div className="overflow-x-auto border-t border-slate-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700" role="region" aria-label="Submission records" tabIndex={0}>
                <table className="w-full text-left text-sm text-slate-700 [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:px-4 [&_th]:py-3">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    {table === "adopters_engaged" && columns.indexOf("training_date") === columns.indexOf("training_name") + 1 ? (
                      <>
                        <tr>
                          {columns.map((column) => column === "training_name" ? (
                            <th key={column} scope="colgroup" colSpan={2} className="whitespace-nowrap bg-blue-100 text-center font-semibold text-blue-900">Training Attended</th>
                          ) : column === "training_date" ? null : (
                            <th key={column} scope="col" rowSpan={2} className="whitespace-nowrap font-semibold">{friendlyLabel(column)}</th>
                          ))}
                          {fields.some((field) => field.kind === "file") ? (
                            <th scope="col" rowSpan={2} className="whitespace-nowrap font-semibold">Supporting attachments</th>
                          ) : null}
                          {user?.role === "Staff" ? <th scope="col" rowSpan={2} className="font-semibold">Actions</th> : null}
                        </tr>
                        <tr>
                          <th scope="col" className="whitespace-nowrap bg-blue-50 font-semibold text-blue-900">Name of Training</th>
                          <th scope="col" className="whitespace-nowrap bg-blue-50 font-semibold text-blue-900">Date</th>
                        </tr>
                      </>
                    ) : (
                      <tr>
                        {columns.map((column) => (
                          <th key={column} scope="col" className="whitespace-nowrap font-semibold">
                            {table === "extension_programs" || table === "extension_projects" ||
                              table === "extension_publications" || table === "faculty_involvement" ||
                              table === "seminars_attended" || table === "student_involvement" ||
                              table === "trainings" || table === "viable_demo_projects"
                              ? submissionFieldLabel(table, column)
                              : friendlyLabel(column)}
                          </th>
                        ))}
                        {hasAttachmentColumn ? (
                          <th scope="col" className="whitespace-nowrap font-semibold">
                            {table === "trainings" || table === "advisory_services" ? "Support Docs"
                              : table === "extension_programs" ? "MOA and Board Resolution"
                                : table === "extension_projects" ? "MOA PDF attachments"
                                  : table === "awards_recognitions" ? "Previously uploaded support PDFs"
                                        : table === "faculty_involvement" || table === "seminars_attended" ||
                                          table === "student_involvement" ? "Attachments"
                                      : "Supporting attachments"}
                          </th>
                        ) : null}
                        {user?.role === "Staff" ? <th scope="col" className="font-semibold">Actions</th> : null}
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => {
                      const submissionId = Number(row.submission_id);
                      const pending = row.decision_status === "Pending";
                      return (
                        <tr key={submissionId} className="border-t border-slate-200 hover:bg-blue-50/40 focus-within:bg-blue-50/40">
                          {columns.map((column) => (
                              <td key={column}>
                                <div className={column === "authors" ? "max-w-xs whitespace-pre-line [overflow-wrap:anywhere]" : "max-w-xs [overflow-wrap:anywhere]"}>
                                  {column === "quarter_id" ? quarterLabel(quarters, row[column]) : <SubmissionTextCell field={column} value={row[column]} />}
                                </div>
                              </td>
                            ))}
                          {hasAttachmentColumn ? (
                            <td>
                              {hasSubmissionAttachments(row)
                                ? <SubmissionAttachmentLinks table={table} submissionId={submissionId} row={row} />
                                : "—"}
                            </td>
                          ) : null}
                          {user?.role === "Staff" ? (
                            <td>
                              {pending ? (
                                <div className="flex gap-2">
                                  <button type="button" className="btn btn-xs btn-outline" onClick={() => beginEdit(row)}>Edit</button>
                                  <button type="button" className="btn btn-xs btn-error btn-outline" onClick={() => remove(submissionId)}>Delete</button>
                                </div>
                              ) : table === "extension_programs" ? (
                                endDateEdit?.id === submissionId ? (
                                  <form onSubmit={updateEndDate} className="grid min-w-44 gap-2">
                                    <label className="grid gap-1 text-xs font-medium">
                                      Date ended (optional)
                                      <input type="date" value={endDateEdit.value} disabled={saving}
                                        onChange={(event) => setEndDateEdit({ id: submissionId, value: event.target.value })}
                                        className="input input-bordered w-full" />
                                    </label>
                                    {endDateError && <p role="alert" className="text-xs text-red-700">{endDateError}</p>}
                                    <div className="flex gap-2">
                                      <button type="submit" className="btn btn-xs btn-primary" disabled={saving}>{saving ? "Saving…" : "Save date"}</button>
                                      <button type="button" className="btn btn-xs btn-ghost" disabled={saving} onClick={() => setEndDateEdit(null)}>Cancel</button>
                                    </div>
                                  </form>
                                ) : (
                                  <button type="button" className="btn btn-xs btn-outline whitespace-nowrap" disabled={saving} onClick={() => {
                                    setEndDateError("");
                                    setEndDateEdit({ id: submissionId, value: String(row.date_ended ?? "") });
                                  }}>Update end date</button>
                                )
                              ) : <span className="whitespace-nowrap text-xs text-slate-500">Locked after review</span>}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
