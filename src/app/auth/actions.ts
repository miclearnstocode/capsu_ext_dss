"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { backendUrl, getSessionUser, SESSION_COOKIE } from "@/lib/flask-api/server";

import { dashboardPath } from "@/lib/flask-api/role-routing";
import { isStrongPassword, passwordRequirements } from "./password-policy";

function redirectWithError(path: "/login" | "/register", message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

async function authenticate(mode: "login" | "signup", formData: FormData) {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  // Only accept a single client-IP header overwritten by a configured ingress.
  const trustedHeader = process.env.TRUSTED_CLIENT_IP_HEADER;
  const proxySecret = process.env.LOGIN_PROXY_SECRET;
  const clientIp = mode === "login" && trustedHeader && proxySecret
    ? (await headers()).get(trustedHeader)
    : null;
  const response = await fetch(`${backendUrl}/session/${mode}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(previous ? { cookie: `${SESSION_COOKIE}=${previous}` } : {}),
      ...(clientIp && proxySecret
        ? { "X-Capsu-Client-IP": clientIp, "X-Capsu-Login-Proxy": proxySecret }
        : {}),
    },
    body: JSON.stringify({
      email: formData.get("email"),
      password: formData.get("password"),
      ...(mode === "signup" ? {
        first_name: formData.get("first_name"),
        middle_name: formData.get("middle_name"),
        last_name: formData.get("last_name"),
        position: formData.get("position"),
        requested_campus_id: formData.get("requested_campus_id"),
      } : {}),
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    const body = await response?.json().catch(() => null);
    redirectWithError(
      mode === "signup" ? "/register" : "/login",
      body?.error || "Authentication service unavailable.",
    );
  }
  const { token } = await response.json();
  let destination: "/account" | ReturnType<typeof dashboardPath> = "/account";
  if (mode === "login") {
    const user = await getSessionUser(token).catch(() => null);
    if (!user) redirectWithError("/login", "Unable to verify your sign-in. Please try again.");
    destination = dashboardPath(user.role);
  }

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SESSION_COOKIE_SECURE === "true" ||
      (process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_SECURE !== "false"),
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
  redirect(destination);
}

export async function login(formData: FormData) {
  await authenticate("login", formData);
}

export async function signup(formData: FormData) {
  const password = formData.get("password");
  if (typeof password !== "string" || !isStrongPassword(password)) {
    redirectWithError("/register", passwordRequirements);
  }
  if (password !== formData.get("confirm-password")) {
    redirectWithError("/register", "Passwords do not match.");
  }
  await authenticate("signup", formData);
}
