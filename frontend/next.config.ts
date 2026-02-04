import type { NextConfig } from "next";

// Base path from environment (e.g., '/re.search')
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Base path for reverse proxy support - Next.js serves at this path
  basePath: basePath || undefined,

  // Avoid trailing-slash redirects (nginx will normalize the base path)
  trailingSlash: false,

  // Enable React strict mode for better development experience
  reactStrictMode: true,

  // PWA headers for service worker and manifest
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: basePath || "/",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800", // 1 week
          },
        ],
      },
      {
        // Security and performance headers for all routes
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
