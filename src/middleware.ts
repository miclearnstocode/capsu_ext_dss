import { NextRequest, NextResponse } from "next/server";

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
  const login = request.nextUrl.pathname === "/login";
  if (!token) {
    return login ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
  }

  const backendUrl = process.env.FLASK_API_URL || "http://127.0.0.1:5400";
  try {
    const response = await fetch(`${backendUrl}/session`, {
      headers: { cookie: `capsu_session=${token}` },
      cache: "no-store",
    });
    if (response.status === 401) {
      const result = login ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
      result.cookies.delete("capsu_session");
      return result;
    }
    if (response.ok) {
      return login ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
    }
  } catch {
    // The backend may be starting or temporarily unavailable.
  }
  return new NextResponse("Authentication service unavailable.", { status: 503 });
}

export const config = {
  matcher: ["/api/backend/:path*", "/((?!_next/|api/|auth/|.*\\..*).*)"],
};
