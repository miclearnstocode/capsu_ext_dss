"use client";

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
    <>
      <div className="mb-4">
        <h1 className="text-1xl font-bold">{title}</h1>
      </div>
      <div className="flex flex-wrap gap-4">
        {forms.map((item) => (
          <VerifyCard
            key={item.id}
            form={item.form}
            status={item.status}
            date={new Date(item.created_at).toLocaleDateString()}
            time={new Date(item.created_at).toLocaleTimeString()}
            campus_id={item.campus_name} // ✅ Campus name instead of campus_id
            form_id={item.id}
            canReview={isAdmin && item.status === "Pending"}
          />
        ))}
        {forms.length === 0 && (
          <p className="text-sm text-gray-500">No {title.toLowerCase()} forms.</p>
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-col p-4">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Verify Forms</h1>
      </div>

      {error ? <p role="alert">{error}</p> : loading ? (
        <p>Loading...</p>
      ) : (
        <>
          {renderSection("Pending for verification", pendingForms)}
          {renderSection("Rejected", rejectedForms)}
          {renderSection("Approved", approvedForms)}
        </>
      )}

      <div className="mt-6" />
    </div>
  );
}
