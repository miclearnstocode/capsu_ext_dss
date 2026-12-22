import type { Metadata } from "next";
import ReviewWorkspace from "../submissions/review-workspace";

export const metadata: Metadata = {
  title: "Review Submissions",
};

export default function VerifyPage() {
  return <ReviewWorkspace />;
}
