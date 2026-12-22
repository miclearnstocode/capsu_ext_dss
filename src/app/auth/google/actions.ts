"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/flask-api/server";
import { GOOGLE_CALLBACK_PATH, GOOGLE_FLOW_COOKIE, googleReturnPath, sha256, type GoogleFlow } from "./flow";

export async function startGoogle(mode: GoogleFlow["mode"], formData: FormData) {
  if (mode !== "login" && mode !== "register" && mode !== "link") redirect("/login");
  const returnPath = googleReturnPath(mode);
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    redirect(`${returnPath}?error=Google+sign-in+is+unavailable.`);
  }

  const cookieStore = await cookies();
  const session = cookieStore.get(SESSION_COOKIE)?.value;
  if (mode === "link" && !session) redirect("/login");
  const flow: GoogleFlow = {
    mode,
    state: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
  };
  if (mode === "link" && session) flow.session = sha256(session);
  if (mode === "register") {
    const role = formData.get("requested_role");
    const campus = formData.get("requested_campus_id");
    if (typeof campus !== "string" || !/^[1-9][0-9]{0,19}$/.test(campus)) {
      redirect("/register?error=Select+a+campus+to+register.");
    }
    flow.requested_role = typeof role === "string" && role.length <= 32 ? role : "Staff";
    flow.requested_campus_id = campus;
  }
  cookieStore.set(GOOGLE_FLOW_COOKIE, JSON.stringify(flow), {
    ...sessionCookieOptions(),
    path: GOOGLE_CALLBACK_PATH,
    maxAge: 10 * 60,
  });

  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    code_challenge: sha256(flow.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
    ...(mode === "register" ? { hd: "capsu.edu.ph" } : {}),
  }).toString();
  redirect(authorization.toString());
}
