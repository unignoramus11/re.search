/// <reference lib="webworker" />

const params = new URL(self.location.href).searchParams;
const basePath = params.get("basePath") || "";

const CACHE_NAME = "re-search-v1";
const OFFLINE_URL = `${basePath}/offline`;

// Assets to cache on install
const PRECACHE_ASSETS = [
  `${basePath}/`,
  `${basePath}/manifest.json`,
  `${basePath}/favicon.ico`,
  `${basePath}/android-icon-192x192.png`,
  `${basePath}/apple-icon-180x180.png`,
];

// Install event - cache essential assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Cache precache assets
      await cache.addAll(PRECACHE_ASSETS);
      // Force the waiting service worker to become the active service worker
      await self.skipWaiting();
    })(),
  );
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Delete old caches
      const cacheKeys = await caches.keys();
      await Promise.all(
        cacheKeys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      // Take control of all pages immediately
      await self.clients.claim();
    })(),
  );
});

// Fetch event - network-first strategy with cache fallback
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") return;

  // Skip cross-origin requests
  if (url.origin !== location.origin) return;

  // Skip API requests (they should always be fresh)
  if (url.pathname.startsWith(`${basePath}/api`)) return;

  // Skip Next.js internal requests
  if (url.pathname.startsWith(`${basePath}/_next`)) {
    // For static assets, use cache-first strategy
    if (url.pathname.includes("/static/")) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedResponse = await cache.match(request);
          if (cachedResponse) return cachedResponse;

          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        })(),
      );
    }
    return;
  }

  // For HTML pages, use network-first strategy
  if (request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch (error) {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) return cachedResponse;

          // Return offline page if available
          const offlineResponse = await caches.match(OFFLINE_URL);
          if (offlineResponse) return offlineResponse;

          // Return a basic offline response
          return new Response(
            "<!DOCTYPE html><html><head><title>Offline</title></head><body><h1>You are offline</h1><p>Please check your internet connection.</p></body></html>",
            {
              headers: { "Content-Type": "text/html" },
            },
          );
        }
      })(),
    );
    return;
  }

  // For other assets (images, fonts, etc.), use stale-while-revalidate
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(request);

      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse.ok) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })(),
  );
});

// Handle push notifications (for future use)
self.addEventListener("push", (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body,
    icon: `${basePath}/android-icon-192x192.png`,
    badge: `${basePath}/android-icon-96x96.png`,
    vibrate: [100, 50, 100],
    data: {
      url: data.url || `${basePath}/`,
    },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Handle notification clicks
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: "window" }).then((clientList) => {
      // If a window is already open, focus it
      for (const client of clientList) {
        if (client.url === event.notification.data.url && "focus" in client) {
          return client.focus();
        }
      }
      // Otherwise, open a new window
      if (clients.openWindow) {
        return clients.openWindow(event.notification.data.url);
      }
    }),
  );
});
