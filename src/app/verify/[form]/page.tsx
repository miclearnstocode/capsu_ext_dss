import { redirect } from "next/navigation";

export default async function LegacyReviewFormPage({ params, searchParams }: {
  params: Promise<{ form: string }>;
  searchParams: Promise<{ quarter?: string }>;
}) {
  const [{ form }, { quarter }] = await Promise.all([params, searchParams]);
  redirect(`/evaluator/submissions/${encodeURIComponent(form)}${quarter ? `?quarter=${encodeURIComponent(quarter)}` : ""}`);
}
