import type { Metadata } from "next";
import { backendUrl } from "@/lib/flask-api/server";
import AuthForm from "../auth/auth-form";
import type { RegistrationCampus } from "../auth/registration-details";

export const metadata: Metadata = {
  title: "Create an account | CAPSU Extension Services",
};

async function getRegistrationCampuses(): Promise<RegistrationCampus[] | null> {
  try {
    const response = await fetch(`${backendUrl}/registration/campuses`, { cache: "no-store" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, campuses] = await Promise.all([searchParams, getRegistrationCampuses()]);
  return <AuthForm mode="register" error={error} campuses={campuses} />;
}
