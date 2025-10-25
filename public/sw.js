// Service Worker for PWA and Offline Support
const CACHE_NAME = "school-ms-v3";
const RUNTIME_CACHE = "runtime-cache";

// Assets to cache on install
const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/favicon.ico",
];

// Install event - cache core assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("Service Worker: Precaching core assets");
      return cache.addAll(PRECACHE_URLS);
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== RUNTIME_CACHE)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch event - network first, fallback to cache
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests except Supabase
  if (url.origin !== location.origin) {
    // Handle Supabase API calls with timeout and better error handling
    if (url.hostname.includes('supabase') || url.pathname.includes('/rest/') || url.pathname.includes('/functions/')) {
      event.respondWith(
        Promise.race([
          fetch(request),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Request timeout')), 10000)
          )
        ]).catch((error) => {
          console.warn('[SW] API request failed:', error.message, '- URL:', url.pathname);
          return new Response(JSON.stringify({ 
            error: 'Service unavailable',
            message: 'The app is offline or the server is unreachable',
            offline: !navigator.onLine 
          }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        })
      );
    }
    return;
  }

  // Skip same-origin API paths - DO NOT CACHE AUTH/SENSITIVE RESPONSES  
  if (url.pathname.includes('/rest/') || url.pathname.includes('/functions/')) {
    event.respondWith(
      fetch(request).catch(() => new Response(JSON.stringify({ error: 'Offline' }), { 
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Clone response for cache
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Network failed, try cache
        return caches.match(request).then((cached) => {
          if (cached) {
            return cached;
          }

          // Return offline page for navigation requests
          if (request.mode === "navigate") {
            return caches.match("/index.html");
          }

          return new Response("Offline", {
            status: 503,
            statusText: "Service Unavailable",
          });
        });
      })
  );
});

// Background sync for offline data
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-offline-data") {
    event.waitUntil(syncOfflineData());
  }
});

async function syncOfflineData() {
  console.log("Service Worker: Syncing offline data");
  
  // Get offline queue from IndexedDB
  const db = await openDatabase();
  const tx = db.transaction("offline_queue", "readonly");
  const store = tx.objectStore("offline_queue");
  const queue = await store.getAll();

  // Process each queued item
  for (const item of queue) {
    try {
      await fetch(item.url, {
        method: item.method,
        headers: item.headers,
        body: JSON.stringify(item.data),
      });

      // Remove from queue on success
      const deleteTx = db.transaction("offline_queue", "readwrite");
      const deleteStore = deleteTx.objectStore("offline_queue");
      await deleteStore.delete(item.id);
    } catch (error) {
      console.error("Service Worker: Failed to sync item", error);
    }
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("school-ms-db", 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("offline_queue")) {
        db.createObjectStore("offline_queue", { keyPath: "id", autoIncrement: true });
      }
    };
  });
}

// Push notification support
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};

  const options = {
    body: data.body || "You have a new notification",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [200, 100, 200],
    data: data.data || {},
    actions: data.actions || [],
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "School MS", options)
  );
});

// Notification click handler
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow(event.notification.data.url || "/")
  );
});
