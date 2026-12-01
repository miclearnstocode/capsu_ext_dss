"use client";

import { useState } from "react";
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
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<
    "approve" | "reject" | ""
  >("");
  const handleConfirm = async () => {
    if (!approvalStatus) return;
    setLoading(true);
    try {
      await api<void>(`/forms/${form_id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: approvalStatus === "approve" ? "Approved" : "Rejected" }),
      });
      window.location.reload();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to review the form.");
    } finally {
      setLoading(false);
    }
  };

  const toggleModal = () => {
    setApprovalStatus("");
    setShowModal(!showModal);
  };

  return (
    <>
      <div
        onClick={toggleModal}
        className={`flex flex-col w-1/6 m-3 p-2 rounded-lg shadow-lg border-2 cursor-pointer
                bg-white hover:bg-blue-200 border-gray-300
                transition duration-300 ease-in-out`}
      >
        <h1 className="text-2xl font-bold">{form}</h1>
        <span
          className={`self-start inline-block text-sm px-1 py-0.5 rounded ${
            status === "Pending"
              ? "bg-yellow-200"
              : status === "Rejected"
              ? "bg-red-200"
              : status === "Approved"
              ? "bg-green-200"
              : ""
          }`}
        >
          {status}
        </span>
        <p className="text-sm font-semibold">{date}</p>
        <p className="text-sm font-semibold">{time}</p>
        <p className="text-sm">{campus_id}</p>
        <p className="text-sm">{form_id}</p>
      </div>

      {/* DaisyUI Modal */}
      {showModal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-2xl">
            <div className="sticky top-0 z-10 bg-white pb-2 mb-2 border-b border-gray-200">
              <h3 className="font-bold text-lg">Form {form} Details</h3>

              {canReview && (
                <div className="flex items-center gap-4 mt-2">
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

                  <button
                    onClick={handleConfirm}
                    disabled={loading || !approvalStatus}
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
              <button className="btn" onClick={toggleModal}>
                Close
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
