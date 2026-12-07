import type { Metadata } from "next";
import ReviewWorkspace from "../submissions/review-workspace";

export const metadata: Metadata = {
  title: "Review Submissions | CAPSU Extension Services",
};

export default function VerifyPage() {
  return <ReviewWorkspace />;
}
