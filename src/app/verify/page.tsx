"use client";

import PageHeading from "../components/page-heading";
import VerifyCard from "../components/verify/VerifyCard";
import { api, type Campus, type FormRecord, type Profile } from "@/lib/flask-api/client";
import { useEffect, useState } from "react";

export default function Test() {

  type Form = FormRecord & { campus_name: string };

  const [pendingForms, setPendingForms] = useState<Form[]>([]);
  const [rejectedForms, setRejectedForms] = useState<Form[]>([]);
  const [approvedForms, setApprovedForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(true);

  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchEverything = async () => {
      setLoading(true);
      try {
        const [campusMapResult, forms, profile] = await Promise.all([
          api<Campus[]>("/campuses"),
          api<FormRecord[]>("/forms"),
          api<Profile>("/profile"),
        ]);

        setIsAdmin(profile.role === "Admin");
        const campusNames = new Map(campusMapResult.map(({ id, campus }) => [id, campus]));
        const enrichedForms = forms.map((form) => ({
          ...form,
          campus_name: campusNames.get(form.campus_id) || "Unknown Campus",
        }));

        setPendingForms(enrichedForms.filter((f) => f.status === "Pending"));
        setRejectedForms(enrichedForms.filter((f) => f.status === "Rejected"));
        setApprovedForms(enrichedForms.filter((f) => f.status === "Approved"));
      } catch (error) {
        setError(error instanceof Error ? error.message : "Unable to load forms.");
      } finally {
        setLoading(false);
      }
    };

    fetchEverything();
  }, []);

  const renderSection = (title: string, forms: Form[]) => (
    <section className="workspace-panel p-4 sm:p-5">
      <header className="mb-4 flex flex-wrap items-center gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <span className="workspace-chip">{forms.length} {forms.length === 1 ? "form" : "forms"}</span>
      </header>
      <div className="workspace-card-grid">
        {forms.map((item) => (
          <VerifyCard
            key={item.id}
            form={item.form}
            status={item.status}
            date={new Date(item.created_at).toLocaleDateString()}
            time={new Date(item.created_at).toLocaleTimeString()}
            campus_id={item.campus_name}
            form_id={item.id}
            canReview={isAdmin && item.status === "Pending"}
          />
        ))}
        {forms.length === 0 && (
          <p className="text-sm text-gray-500">No forms in this status.</p>
        )}
      </div>
    </section>
  );

  return (
    <div>
      <PageHeading title="Verify Forms" description="Review submissions and check their status." />

      {error ? <p className="workspace-error" role="alert">{error}</p> : loading ? (
        <p className="workspace-panel workspace-status">Loading forms…</p>
      ) : (
        <div className="grid gap-4">
          {renderSection("Pending for verification", pendingForms)}
          {renderSection("Rejected", rejectedForms)}
          {renderSection("Approved", approvedForms)}
        </div>
      )}
    </div>
  );
}
