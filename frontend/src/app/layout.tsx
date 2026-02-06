import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MobileLayoutWrapper } from "@/components/MobileLayoutWrapper";
import { Toaster } from "sonner";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ServiceWorkerProvider } from "@/components/providers/ServiceWorkerProvider";
import { AuthGuard } from "@/components/providers/AuthGuard";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";

const APP_NAME = "re.search";
const APP_DEFAULT_TITLE = "re.search";
const APP_TITLE_TEMPLATE = "%s | re.search";
const APP_DESCRIPTION =
  "A modern social platform for researchers featuring AI-powered content generation, podcast creation, video reels, and community discussions.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#000000" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// Get base path for metadata URLs
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://irel.iiit.ac.in/re.search";
// Use appUrl directly if it already contains the basePath, otherwise append it
const fullAppUrl = (basePath && appUrl.endsWith(basePath)) ? appUrl : `${appUrl}${basePath}`;

export const metadata: Metadata = {
  // Base URL for resolving relative URLs (includes basePath)
  metadataBase: new URL(fullAppUrl),

  // Basic metadata
  title: {
    default: APP_DEFAULT_TITLE,
    template: APP_TITLE_TEMPLATE,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  generator: "Next.js",
  keywords: [
    "research",
    "academic",
    "arxiv",
    "AI",
    "podcast",
    "reels",
    "community",
    "IIIT",
    "papers",
    "science",
    "education",
  ],
  authors: [{ name: "Team Hadron" }],
  creator: "Team Hadron",
  publisher: "Team Hadron",

  // PWA & Mobile - manifest.ts generates /manifest.webmanifest automatically
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
    startupImage: [
      {
        url: "/apple-icon-180x180.png",
        media:
          "(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2)",
      },
    ],
  },
  formatDetection: {
    telephone: false,
    date: false,
    email: false,
    address: false,
  },

  // Icons
  icons: {
    icon: [
      {
        url: `${basePath}/favicon-16x16.png`,
        sizes: "16x16",
        type: "image/png",
      },
      {
        url: `${basePath}/favicon-32x32.png`,
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: `${basePath}/favicon-96x96.png`,
        sizes: "96x96",
        type: "image/png",
      },
      { url: `${basePath}/favicon.ico` },
    ],
    apple: [
      {
        url: `${basePath}/apple-icon-57x57.png`,
        sizes: "57x57",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-60x60.png`,
        sizes: "60x60",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-72x72.png`,
        sizes: "72x72",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-76x76.png`,
        sizes: "76x76",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-114x114.png`,
        sizes: "114x114",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-120x120.png`,
        sizes: "120x120",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-144x144.png`,
        sizes: "144x144",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-152x152.png`,
        sizes: "152x152",
        type: "image/png",
      },
      {
        url: `${basePath}/apple-icon-180x180.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
    other: [
      {
        rel: "icon",
        type: "image/png",
        sizes: "192x192",
        url: `${basePath}/android-icon-192x192.png`,
      },
      {
        rel: "mask-icon",
        url: `${basePath}/logo.png`,
        color: "#000000",
      },
    ],
  },

  // Open Graph (Social sharing)
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    url: fullAppUrl,
    title: {
      default: APP_DEFAULT_TITLE,
      template: APP_TITLE_TEMPLATE,
    },
    description: APP_DESCRIPTION,
    locale: "en_US",
    images: [
      {
        url: `${fullAppUrl}/logo.png`,
        width: "1024",
        height: "1024",
        alt: "re.search Logo",
        type: "image/png",
      },
    ],
  },

  // Twitter Card
  twitter: {
    card: "summary_large_image",
    title: {
      default: APP_DEFAULT_TITLE,
      template: APP_TITLE_TEMPLATE,
    },
    description: APP_DESCRIPTION,
    images: [`${fullAppUrl}/logo.png`],
  },

  // Robots & Indexing
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Other
  category: "technology",
  classification: "Education, Research, Social",
  other: {
    "mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#000000",
    "msapplication-TileImage": "/ms-icon-144x144.png",
    "msapplication-config": "/browserconfig.xml",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-black text-foreground">
        <ServiceWorkerProvider>
          <QueryProvider>
            <MobileLayoutWrapper>
              <AuthGuard>
                <main className="flex-1 w-full h-full overflow-y-auto overflow-x-hidden relative scrollbar-hide bg-black">
                  {children}
                </main>
                <InstallPrompt />
                <Toaster theme="dark" position="top-center" closeButton />
              </AuthGuard>
            </MobileLayoutWrapper>
          </QueryProvider>
        </ServiceWorkerProvider>
      </body>
    </html>
  );
}
