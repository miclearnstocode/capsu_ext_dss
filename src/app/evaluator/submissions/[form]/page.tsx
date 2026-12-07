import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/flask-api/server";
import ReviewWorkspace from "../../../submissions/review-workspace";
import { SUBMISSION_TABLE_LABELS } from "../../../submissions/table-labels";

export default async function ReviewFormPage({ params, searchParams }: {
  params: Promise<{ form: string }>;
  searchParams: Promise<{ quarter?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "Evaluator") redirect("/verify");

  const [{ form }, { quarter }] = await Promise.all([params, searchParams]);
  if (!SUBMISSION_TABLE_LABELS.some(({ name }) => name === form)) notFound();
  return <ReviewWorkspace key={`${form}:${quarter ?? ""}`} form={form} initialQuarter={quarter} />;
}
