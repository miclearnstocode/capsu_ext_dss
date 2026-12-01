import type { Metadata } from "next";
import AuthForm from "../auth/auth-form";

export const metadata: Metadata = {
  title: "Sign in | CAPSU Extension Services",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <AuthForm mode="login" error={error} />;
}
