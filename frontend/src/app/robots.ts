import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // APP_URL should be the full public URL including base path
  // e.g., https://something.iiit.ac.in/Re.Search
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://Re.Search.app";
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

  return {
    rules: [
      {
        userAgent: "*",
        allow: `${basePath}/`,
        disallow: [
          `${basePath}/admin`,
          `${basePath}/api/`,
          `${basePath}/_next/`,
        ],
      },
    ],
    sitemap: `${baseUrl}${basePath}/sitemap.xml`,
  };
}
