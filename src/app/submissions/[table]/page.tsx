import type { Metadata } from "next";
import SubmissionTableWorkspace from "../table-workspace";

export const metadata: Metadata = {
  title: "Submissions | CAPSU Extension Services",
};

export default async function SubmissionTablePage({
  params,
}: {
  params: Promise<{ table: string }>;
}) {
  const { table } = await params;
  return <SubmissionTableWorkspace table={table} />;
}
