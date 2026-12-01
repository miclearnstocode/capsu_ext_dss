import { NextRequest, NextResponse } from "next/server";
import { backendUrl, SESSION_COOKIE } from "@/lib/flask-api/server";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (origin !== `https://${host}` && origin !== `http://${host}`) {
    return new NextResponse("Invalid origin.", { status: 403 });
  }
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const result = await fetch(`${backendUrl}/session`, {
      method: "DELETE",
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    }).catch(() => null);
    if (!result?.ok) return new NextResponse("Sign-out service unavailable.", { status: 503 });
  }
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
