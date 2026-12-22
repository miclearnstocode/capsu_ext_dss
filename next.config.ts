import type { NextConfig } from "next";

const backendUrl = process.env.FLASK_API_URL || "http://127.0.0.1:5400";

const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  async rewrites() {
    return [
      { source: "/api/backend/admin-management/:path*", destination: `${backendUrl}/admin-management/:path*` },
      { source: "/api/backend/dashboard/submission-summary", destination: `${backendUrl}/dashboard/submission-summary` },
      { source: "/api/backend/evaluators/:path*", destination: `${backendUrl}/evaluators/:path*` },
      { source: "/api/backend/profile", destination: `${backendUrl}/profile` },
      { source: "/api/backend/session", destination: `${backendUrl}/session` },
      { source: "/api/backend/submission-tables", destination: `${backendUrl}/submission-tables` },
      { source: "/api/backend/submission-quarters", destination: `${backendUrl}/submission-quarters` },
      { source: "/api/backend/submissions", destination: `${backendUrl}/submissions` },
      { source: "/api/backend/submissions/:path*", destination: `${backendUrl}/submissions/:path*` },
      { source: "/api/backend/quarters", destination: `${backendUrl}/quarters` },
      { source: "/api/backend/campuses", destination: `${backendUrl}/campuses` },
      { source: "/api/backend/forms/:path*", destination: `${backendUrl}/forms/:path*` },
      { source: "/api/backend/reports", destination: `${backendUrl}/reports` },
      { source: "/api/backend/reports/:path*", destination: `${backendUrl}/reports/:path*` },
      { source: "/api/backend/records", destination: `${backendUrl}/records` },
      { source: "/api/backend/attachments/:path*", destination: `${backendUrl}/attachments/:path*` },
      { source: "/api/backend/submission-attachments/:path*", destination: `${backendUrl}/submission-attachments/:path*` },
      { source: "/api/backend/notifications", destination: `${backendUrl}/notifications` },
    ];
  },
};

export default nextConfig;
