import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // APP_URL is the domain, BASE_PATH is the path prefix
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://irel.iiit.ac.in/re.search";
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const fullBaseUrl = `${baseUrl}${basePath}`;

  // Static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: fullBaseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${fullBaseUrl}/home`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${fullBaseUrl}/explore`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${fullBaseUrl}/podcasts`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${fullBaseUrl}/reels`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${fullBaseUrl}/community`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: `${fullBaseUrl}/labs`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  return staticRoutes;
}
