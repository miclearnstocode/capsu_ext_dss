import { NextRequest, NextResponse } from "next/server";
import type { User } from "@/lib/flask-api/client";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import { backendUrl, SESSION_COOKIE, sessionCookieOptions } from "@/lib/flask-api/server";
import { GOOGLE_CALLBACK_PATH, GOOGLE_FLOW_COOKIE, googleReturnPath, sha256, type GoogleFlow } from "../flow";

export async function GET(request: NextRequest) {
  let flow: GoogleFlow | undefined;
  const cookie = request.cookies.get(GOOGLE_FLOW_COOKIE)?.value;
  try {
    flow = cookie ? JSON.parse(cookie) : undefined;
  } catch {
    // Restart the authorization flow if its cookie cannot be read.
  }
  const origin = process.env.GOOGLE_OAUTH_REDIRECT_URI || request.url;
  const mode = flow?.mode === "register" || flow?.mode === "link" ? flow.mode : "login";
  const returnPath = googleReturnPath(mode);
  const redirect = (path: string, error?: string) => {
    const destination = new URL(path, origin);
    if (error) destination.searchParams.set("error", error);
    const response = NextResponse.redirect(destination, 303);
    response.cookies.set(GOOGLE_FLOW_COOKIE, "", { ...sessionCookieOptions(), path: GOOGLE_CALLBACK_PATH, maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!flow || !state || state !== flow.state) {
    return redirect(returnPath, "Google sign-in expired. Please try again.");
  }
  if (!code) return redirect(returnPath, "Google sign-in was canceled. Please try again.");
  const previous = request.cookies.get(SESSION_COOKIE)?.value;
  if (mode === "link" && (!previous || sha256(previous) !== flow.session)) {
    return redirect(returnPath, "Your session changed. Start connecting Google again.");
  }

  const response = await fetch(`${backendUrl}/session/google`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(previous ? { cookie: `${SESSION_COOKIE}=${previous}` } : {}),
    },
    body: JSON.stringify({
      mode,
      code,
      verifier: flow.verifier,
      requested_role: flow.requested_role,
      requested_campus_id: flow.requested_campus_id,
    }),
    cache: "no-store",
  }).catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response?.ok || typeof result?.token !== "string") {
    return redirect(returnPath, result?.error || "Google sign-in is unavailable. Please try again.");
  }

  const destination = mode === "link" ? "/account?google=connected"
    : mode === "register" ? "/account" : dashboardPath(result.role as User["role"]);
  const complete = redirect(destination);
  complete.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions());
  return complete;
}
