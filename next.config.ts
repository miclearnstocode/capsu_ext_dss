import type { NextConfig } from "next";

const backendUrl = process.env.FLASK_API_URL || "http://127.0.0.1:5400";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/api/backend/profile", destination: `${backendUrl}/profile` },
      { source: "/api/backend/quarters", destination: `${backendUrl}/quarters` },
      { source: "/api/backend/campuses", destination: `${backendUrl}/campuses` },
      { source: "/api/backend/forms/:path*", destination: `${backendUrl}/forms/:path*` },
      { source: "/api/backend/records", destination: `${backendUrl}/records` },
      { source: "/api/backend/attachments/:path*", destination: `${backendUrl}/attachments/:path*` },
      { source: "/api/backend/notifications", destination: `${backendUrl}/notifications` },
    ];
  },
};

export default nextConfig;
