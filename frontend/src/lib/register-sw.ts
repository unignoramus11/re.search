export function registerServiceWorker() {
  if (typeof window === "undefined") return;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      try {
        // Get base path from current URL
        const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
        const basePath = pathMatch ? pathMatch[1] : "";
        const registration = await navigator.serviceWorker.register(
          `${basePath}/sw.js`,
          { scope: `${basePath}/` },
        );

        // Check for updates on page load
        registration.update();

        // Listen for new service worker updates
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              // New content is available, you could show a toast here
              console.log("New version available! Refresh the page to update.");
            }
          });
        });

        console.log("Service Worker registered successfully:", registration);
      } catch (error) {
        console.error("Service Worker registration failed:", error);
      }
    });

    // Handle controller change (when a new service worker takes over)
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }
}

export function unregisterServiceWorker() {
  if (typeof window === "undefined") return;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then((registration) => {
      registration.unregister();
    });
  }
}
