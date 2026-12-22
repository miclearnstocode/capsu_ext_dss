import type { Metadata } from "next";
import SubmissionTableWorkspace from "../table-workspace";
import { SUBMISSION_TABLE_LABELS } from "../table-labels";

export const metadata: Metadata = {
  title: "Submissions",
};

export const dynamicParams = false;

export function generateStaticParams() {
  return SUBMISSION_TABLE_LABELS.map(({ name }) => ({ table: name }));
}

export default async function SubmissionTablePage({
  params,
}: {
  params: Promise<{ table: string }>;
}) {
  const { table } = await params;
  return <SubmissionTableWorkspace table={table} />;
}
