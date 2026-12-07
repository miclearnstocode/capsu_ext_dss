"use client";

import { ArrowUpRight, ClipboardCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/flask-api/client";
import A1A2A3Form from "./A1A2A3/Form";

export default function VerifyCard({
  form,
  status,
  date,
  time,
  form_id,
  campus_id,
  canReview,
}: {
  form: string;
  status: string;
  date: string;
  time: string;
  form_id: number;
  campus_id: string;
  canReview: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<
    "approve" | "reject" | ""
  >("");
  const handleConfirm = async () => {
    if (!approvalStatus || (approvalStatus === "reject" && !reason.trim())) return;
    setReviewError("");
    setLoading(true);
    try {
      await api<void>(`/forms/${form_id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: approvalStatus === "approve" ? "Approved" : "Rejected", reason: reason.trim() }),
      });
      window.location.reload();
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "Unable to review the form.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (showModal && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [showModal]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setApprovalStatus("");
          setReason("");
          setReviewError("");
          setShowModal(true);
        }}
        aria-haspopup="dialog"
        className="flex min-w-0 cursor-pointer items-start gap-3 rounded-2xl border border-[#e4eafa] bg-[#f8faff] p-4 text-left transition-colors hover:border-blue-300"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700">
          <ClipboardCheck aria-hidden="true" className="size-5" />
        </span>
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="font-semibold text-[#10163e]">{form}</span>
          <span className="text-sm text-[#515d82]">{campus_id}</span>
          <span className="text-xs text-[#515d82]">Form #{form_id} · {date} · {time}</span>
          <span className={`mt-1 w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
            status === "Pending" ? "bg-amber-100 text-amber-800" :
            status === "Rejected" ? "bg-rose-100 text-rose-800" :
            status === "Approved" ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
          }`}>{status}</span>
        </span>
        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-[#515d82]" />
      </button>

      {showModal && (
        <dialog ref={dialog} className="modal" onClose={() => setShowModal(false)} aria-labelledby={`review-heading-${form_id}`}>
          <div className="modal-box workspace-panel max-w-2xl">
            <div className="sticky top-0 z-10 mb-2 border-b border-blue-100 bg-white pb-3">
              <h3 id={`review-heading-${form_id}`} className="text-lg font-semibold tracking-tight">Form {form} Details</h3>

              {canReview && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="approval_status"
                      value="approve"
                      id="approve"
                      className="radio radio-success border"
                      onChange={() => setApprovalStatus("approve")}
                    />
                    <label htmlFor="approve" className="font-medium">
                      Approve
                    </label>

                    <input
                      type="radio"
                      name="approval_status"
                      value="reject"
                      id="reject"
                      className="radio radio-error ml-4 border"
                      onChange={() => setApprovalStatus("reject")}
                    />
                    <label htmlFor="reject" className="font-medium">
                      Reject
                    </label>
                  </div>

                  {approvalStatus && (
                    <label className="w-full text-sm font-semibold">
                      {approvalStatus === "reject" ? "Reason for rejection" : "Review note (optional)"}
                      <textarea className="textarea mt-2" value={reason} maxLength={2000}
                        onChange={(event) => setReason(event.target.value)} />
                    </label>
                  )}
                  {reviewError && <p className="workspace-error w-full" role="alert">{reviewError}</p>}
                  <button
                    onClick={handleConfirm}
                    disabled={loading || !approvalStatus || (approvalStatus === "reject" && !reason.trim())}
                    className="btn btn-primary ml-auto"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <p>Loading...</p>
            ) : (
              <div className="py-4">
                {form === "A1 A2 A3" ? (
                  <>
                    <A1A2A3Form form_id={form_id} />
                  </>
                ) : (
                  <pre className="bg-gray-100 p-2 rounded">
                    No form details are available.
                  </pre>
                )}
              </div>
            )}

            <div className="modal-action">
              <button className="btn btn-outline" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
