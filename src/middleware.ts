import { NextRequest, NextResponse } from "next/server";
import type { User } from "@/lib/flask-api/client";
import { dashboardPath } from "@/lib/flask-api/role-routing";

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/backend/")) {
    if (["POST", "PATCH", "DELETE"].includes(request.method)) {
      const origin = request.headers.get("origin");
      const host = request.headers.get("host");
      if (origin !== `https://${host}` && origin !== `http://${host}`) {
        return new NextResponse("Invalid origin.", { status: 403 });
      }
    }
    return NextResponse.next();
  }

  const token = request.cookies.get("capsu_session")?.value;
  const { pathname } = request.nextUrl;
  if (pathname === "/privacy-policy" || pathname === "/terms-of-use") return NextResponse.next();
  const publicAuthPage = ["/login", "/register"].includes(pathname);
  if (!token) {
    return publicAuthPage ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
  }

  const backendUrl = process.env.FLASK_API_URL || "http://127.0.0.1:5400";
  try {
    const response = await fetch(`${backendUrl}/session`, {
      headers: { cookie: `capsu_session=${token}` },
      cache: "no-store",
    });
    if (response.status === 401) {
      const result = publicAuthPage ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
      result.cookies.delete("capsu_session");
      return result;
    }
    if (response.ok) {
      const adminPage = pathname === "/admin" || pathname.startsWith("/admin/");
      const evaluatorPage = pathname === "/evaluator" || pathname.startsWith("/evaluator/");
      const submissionPage = pathname === "/submissions" || pathname.startsWith("/submissions/");
      if (publicAuthPage || pathname === "/" || adminPage || evaluatorPage || submissionPage) {
        const { role }: User = await response.json();
        const destination = dashboardPath(role);
        if (
          publicAuthPage ||
          (pathname === "/" && destination !== "/") ||
          (adminPage && role !== "Admin") ||
          (evaluatorPage && role !== "Evaluator") ||
          (submissionPage && role !== "Staff")
        ) {
          return NextResponse.redirect(new URL(destination, request.url));
        }
      }
      return NextResponse.next();
    }
  } catch {
    // The backend may be starting or temporarily unavailable.
  }
  return new NextResponse("Authentication service unavailable.", { status: 503 });
}

export const config = {
  matcher: ["/api/backend/:path*", "/((?!_next/|api/|auth/|.*\\..*).*)"],
};
