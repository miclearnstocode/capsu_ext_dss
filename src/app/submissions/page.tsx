import type { Metadata } from "next";
import SubmissionTableIndex from "./table-index";

export const metadata: Metadata = {
  title: "Submission Forms",
};

export default function SubmissionTablesPage() {
  return <SubmissionTableIndex />;
}
