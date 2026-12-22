"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { backendUrl, getSessionUser, SESSION_COOKIE, sessionCookieOptions } from "@/lib/flask-api/server";

import { dashboardPath } from "@/lib/flask-api/role-routing";

function redirectWithError(message: string): never {
  redirect(`/login?error=${encodeURIComponent(message)}`);
}

export async function login(formData: FormData) {
  const cookieStore = await cookies();
  const previous = cookieStore.get(SESSION_COOKIE)?.value;
  // Only accept a single client-IP header overwritten by a configured ingress.
  const trustedHeader = process.env.TRUSTED_CLIENT_IP_HEADER;
  const proxySecret = process.env.LOGIN_PROXY_SECRET;
  const clientIp = trustedHeader && proxySecret
    ? (await headers()).get(trustedHeader)
    : null;
  const response = await fetch(`${backendUrl}/session/login`, {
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
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    const body = await response?.json().catch(() => null);
    redirectWithError(body?.error || "Authentication service unavailable.");
  }
  const { token } = await response.json();
  const user = await getSessionUser(token).catch(() => null);
  if (!user) redirectWithError("Unable to verify your sign-in. Please try again.");

  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
  redirect(dashboardPath(user.role));
}
