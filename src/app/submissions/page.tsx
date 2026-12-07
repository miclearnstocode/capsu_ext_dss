import type { Metadata } from "next";
import SubmissionTableIndex from "./table-index";

export const metadata: Metadata = {
  title: "Submission Forms | CAPSU Extension Services",
};

export default function SubmissionTablesPage() {
  return <SubmissionTableIndex />;
}
