import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  // Get base path from environment (e.g., '/re.search')
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

  return {
    name: "re.search - Where Ideas Collide",
    short_name: "re.search",
    description:
      "A modern social platform for researchers featuring AI-powered content generation, podcast creation, video reels, and community discussions.",
    start_url: `${basePath || "/"}?source=pwa`,
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    orientation: "portrait-primary",
    scope: basePath || "/",
    lang: "en",
    dir: "ltr",
    categories: ["education", "social", "productivity"],
    icons: [
      {
        src: `${basePath}/android-icon-36x36.png`,
        sizes: "36x36",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/android-icon-48x48.png`,
        sizes: "48x48",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/android-icon-72x72.png`,
        sizes: "72x72",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/android-icon-96x96.png`,
        sizes: "96x96",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/android-icon-144x144.png`,
        sizes: "144x144",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/android-icon-192x192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/ms-icon-310x310.png`,
        sizes: "310x310",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/apple-icon-180x180.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
    screenshots: [],
    prefer_related_applications: false,
    related_applications: [],
    shortcuts: [
      {
        name: "Explore Research",
        short_name: "Explore",
        description: "Discover new research papers",
        url: `${basePath}/explore`,
        icons: [{ src: `${basePath}/android-icon-96x96.png`, sizes: "96x96" }],
      },
      {
        name: "Podcasts",
        short_name: "Podcasts",
        description: "Listen to AI-generated podcasts",
        url: `${basePath}/podcasts`,
        icons: [{ src: `${basePath}/android-icon-96x96.png`, sizes: "96x96" }],
      },
      {
        name: "Community",
        short_name: "Community",
        description: "Join research discussions",
        url: `${basePath}/community`,
        icons: [{ src: `${basePath}/android-icon-96x96.png`, sizes: "96x96" }],
      },
    ],
  };
}
