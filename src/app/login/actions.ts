"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendUrl, SESSION_COOKIE } from "@/lib/flask-api/server";

async function authenticate(mode: "login" | "signup", formData: FormData) {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  const response = await fetch(`${backendUrl}/session/${mode}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(previous ? { cookie: `${SESSION_COOKIE}=${previous}` } : {}),
    },
    body: JSON.stringify({ email: formData.get("email"), password: formData.get("password") }),
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    const body = await response?.json().catch(() => null);
    redirect(`/login?error=${encodeURIComponent(body?.error || "Authentication service unavailable.")}`);
  }
  const { token } = await response.json();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SESSION_COOKIE_SECURE === "true" ||
      (process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_SECURE !== "false"),
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
  redirect("/account");
}

export async function login(formData: FormData) {
  await authenticate("login", formData);
}

export async function signup(formData: FormData) {
  await authenticate("signup", formData);
}
