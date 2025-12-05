// Service Worker for PWA and Offline Support
// Enhanced version with better caching strategies and Android support

const CACHE_VERSION = "4";
const CACHE_NAME = `schoolhub-v${CACHE_VERSION}`;
const RUNTIME_CACHE = `schoolhub-runtime-v${CACHE_VERSION}`;
const IMAGE_CACHE = `schoolhub-images-v${CACHE_VERSION}`;
const API_CACHE = `schoolhub-api-v${CACHE_VERSION}`;

// Assets to cache on install (critical resources)
const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/offline.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
];

// Cache strategies
const CACHE_STRATEGIES = {
  // Network first, fallback to cache (for dynamic content)
  NETWORK_FIRST: "network-first",
  // Cache first, fallback to network (for static assets)
  CACHE_FIRST: "cache-first",
  // Network only (for API calls)
  NETWORK_ONLY: "network-only",
  // Cache only (for offline fallbacks)
  CACHE_ONLY: "cache-only",
  // Stale while revalidate (for frequently updated content)
  STALE_WHILE_REVALIDATE: "stale-while-revalidate",
};

// Install event - cache core assets
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker v" + CACHE_VERSION);

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Precaching core assets");
      return cache.addAll(PRECACHE_URLS).catch((error) => {
        console.error("[SW] Failed to precache some assets:", error);
        // Continue even if some assets fail to cache
        return Promise.resolve();
      });
    }).catch((error) => {
      // Enhanced error handling for Firefox and other browsers
      console.error("[SW] Cache open failed:", error);
      // Return resolved promise to prevent install failure
      return Promise.resolve();
    })
  );

  // Skip waiting to activate immediately for faster activation
  // This helps with test environments where immediate activation is needed
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  console.log("[SW] Activating service worker v" + CACHE_VERSION);

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            // Delete old caches that don't match current version
            return (
              name !== CACHE_NAME &&
              name !== RUNTIME_CACHE &&
              name !== IMAGE_CACHE &&
              name !== API_CACHE &&
              name.startsWith("schoolhub-") // Only delete our caches
            );
          })
          .map((name) => {
            console.log("[SW] Deleting old cache:", name);
            return caches.delete(name);
          })
      );
    })
  );

  // Take control of all pages immediately
  self.clients.claim();
});

// Helper: Network first strategy
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    throw error;
  }
}

// Helper: Cache first strategy
async function cacheFirst(request, cacheName) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    throw error;
  }
}

// Helper: Stale while revalidate
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cachedResponse = await caches.match(request);

  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  });

  return cachedResponse || fetchPromise;
}

// Fetch event - handle all network requests
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // Skip cross-origin requests (except for same-origin API calls)
  if (url.origin !== location.origin) {
    // Allow Supabase API calls to go through
    if (!url.hostname.includes("supabase.co")) {
      return;
    }
  }

  // API calls - network only with offline fallback
  if (
    url.pathname.includes("/rest/") ||
    url.pathname.includes("/functions/") ||
    url.pathname.includes("/auth/")
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache successful API responses for a short time
          if (response.ok && request.method === "GET") {
            // IMPORTANT: Clone response BEFORE returning it to avoid "Response body already used" error
            const responseToCache = response.clone();
            caches.open(API_CACHE).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          // Try to return cached API response if available
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // Return offline response for API calls
            return new Response(
              JSON.stringify({
                error: "Offline",
                message: "The app is offline and cannot make API requests.",
              }),
              {
                status: 503,
                headers: { "Content-Type": "application/json" },
              }
            );
          });
        })
    );
    return;
  }

  // Images - cache first with long TTL
  if (
    request.destination === "image" ||
    url.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|ico)$/i)
  ) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE));
    return;
  }

  // Static assets (JS, CSS, fonts) - cache first
  if (
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "font" ||
    url.pathname.match(/\.(js|css|woff|woff2|ttf|eot)$/i)
  ) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
    return;
  }

  // HTML pages - network first with cache fallback
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      networkFirst(request, RUNTIME_CACHE).catch(() => {
        // If network fails and no cache, return offline page
        return caches.match("/offline.html");
      })
    );
    return;
  }

  // Default: network first for other resources
  event.respondWith(networkFirst(request, RUNTIME_CACHE));
});

// Background sync for offline data
self.addEventListener("sync", (event) => {
  console.log("[SW] Background sync triggered:", event.tag);

  if (event.tag === "sync-offline-data") {
    event.waitUntil(syncOfflineData());
  }
});

async function syncOfflineData() {
  try {
    console.log("[SW] Starting offline data sync");

    // Get offline queue from IndexedDB
    const db = await openDatabase();
    const tx = db.transaction("offline_queue", "readonly");
    const store = tx.objectStore("offline_queue");
    const queue = await store.getAll();

    console.log(`[SW] Found ${queue.length} items in offline queue`);

    // Process each queued item
    for (const item of queue) {
      try {
        const response = await fetch(item.url, {
          method: item.method,
          headers: item.headers,
          body: JSON.stringify(item.data),
        });

        if (response.ok) {
          // Remove from queue on success
          const deleteTx = db.transaction("offline_queue", "readwrite");
          const deleteStore = deleteTx.objectStore("offline_queue");
          await deleteStore.delete(item.id);
          console.log(`[SW] Synced item ${item.id}`);
        }
      } catch (error) {
        console.error(`[SW] Failed to sync item ${item.id}:`, error);
        // Will retry on next sync
      }
    }

    console.log("[SW] Offline data sync completed");
  } catch (error) {
    console.error("[SW] Error during offline data sync:", error);
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("BrightPathOfflineQueue", 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("offline_queue")) {
        db.createObjectStore("offline_queue", { keyPath: "id" });
      }
    };
  });
}

// Push notification support
self.addEventListener("push", (event) => {
  console.log("[SW] Push notification received");

  const data = event.data ? event.data.json() : {};

  const options = {
    body: data.body || "You have a new notification",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    image: data.image,
    vibrate: [200, 100, 200],
    data: data.data || {},
    actions: data.actions || [],
    requireInteraction: data.requireInteraction || false,
    tag: data.tag || "default",
    timestamp: Date.now(),
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "SchoolHub", options)
  );
});

// Notification click handler
self.addEventListener("notificationclick", (event) => {
  console.log("[SW] Notification clicked");

  event.notification.close();

  const urlToOpen = event.notification.data?.url || "/";

  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clientList) => {
        // Check if there's already a window open
        for (const client of clientList) {
          if (client.url === urlToOpen && "focus" in client) {
            return client.focus();
          }
        }
        // Open new window
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// Handle messages from the app
self.addEventListener("message", (event) => {
  console.log("[SW] Message received:", event.data);

  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (event.data && event.data.type === "CACHE_URLS") {
    // Cache additional URLs on demand
    event.waitUntil(
      caches.open(RUNTIME_CACHE).then((cache) => {
        return cache.addAll(event.data.urls);
      })
    );
  }

  if (event.data && event.data.type === "CLEAR_CACHE") {
    // Clear specific cache
    event.waitUntil(
      caches.delete(event.data.cacheName).then(() => {
        return event.ports[0].postMessage({ success: true });
      })
    );
  }
});

// Periodic background sync (if supported)
if ("periodicSync" in self.registration) {
  self.addEventListener("periodicsync", (event) => {
    if (event.tag === "sync-data") {
      event.waitUntil(syncOfflineData());
    }
  });
}
