/**
 * Enhanced Service Worker with Background Sync
 *
 * Handles:
 * - Background sync events
 * - Offline caching
 * - Push notifications
 */

import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import {
  CacheFirst,
  NetworkFirst,
  StaleWhileRevalidate,
} from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";

// Precache generated assets
precacheAndRoute(self.__WB_MANIFEST || []);

// ============================================
// Background Sync Event Listeners
// ============================================

self.addEventListener("sync", (event) => {
  // console.log("[SW] Background sync event:", event.tag);

  if (event.tag === "attendance-sync") {
    event.waitUntil(syncAttendance());
  } else if (event.tag === "grades-sync") {
    event.waitUntil(syncGrades());
  } else if (event.tag === "messages-sync") {
    event.waitUntil(syncMessages());
  }
});

/**
 * Sync attendance records
 */
async function syncAttendance() {
  // console.log("[SW] Syncing attendance...");

  try {
    const db = await openIndexedDB();
    const pendingAttendance = await db.getAllFromIndex(
      "syncQueue",
      "by-type",
      "attendance"
    );

    for (const item of pendingAttendance) {
      try {
        const response = await fetch("/api/attendance", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(item.data),
        });

        if (response.ok) {
          // Remove from queue
          await db.delete("syncQueue", item.id);
          // console.log("[SW] ✓ Attendance synced:", item.id);
        }
      } catch (error) {
        console.error("[SW] ✗ Attendance sync failed:", error);
      }
    }
  } catch (error) {
    console.error("[SW] Error in syncAttendance:", error);
  }
}

/**
 * Sync grades
 */
async function syncGrades() {
  // console.log("[SW] Syncing grades...");

  try {
    const db = await openIndexedDB();
    const pendingGrades = await db.getAllFromIndex(
      "syncQueue",
      "by-type",
      "grades"
    );

    for (const item of pendingGrades) {
      try {
        const response = await fetch("/api/grades", {
          method: item.operation === "update" ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(item.data),
        });

        if (response.ok) {
          await db.delete("syncQueue", item.id);
          // console.log("[SW] ✓ Grade synced:", item.id);
        }
      } catch (error) {
        console.error("[SW] ✗ Grade sync failed:", error);
      }
    }
  } catch (error) {
    console.error("[SW] Error in syncGrades:", error);
  }
}

/**
 * Sync messages
 */
async function syncMessages() {
  // console.log("[SW] Syncing messages...");

  try {
    const db = await openIndexedDB();
    const pendingMessages = await db.getAllFromIndex(
      "syncQueue",
      "by-type",
      "messages"
    );

    for (const item of pendingMessages) {
      try {
        const response = await fetch("/api/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(item.data),
        });

        if (response.ok) {
          await db.delete("syncQueue", item.id);
          // console.log("[SW] ✓ Message synced:", item.id);
        }
      } catch (error) {
        console.error("[SW] ✗ Message sync failed:", error);
      }
    }
  } catch (error) {
    console.error("[SW] Error in syncMessages:", error);
  }
}

// ... (rest of the file)

self.addEventListener("install", (event) => {
  // console.log("[SW] Service Worker installing...");
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // console.log("[SW] Service Worker activating...");
  event.waitUntil(clients.claim());
});

// console.log("[SW] Service Worker loaded");
/**
 * Open IndexedDB in Service Worker context
 */
async function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("brightpath-offline", 1);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ============================================
// Caching Strategies
// ============================================

// API requests: Network first, fallback to cache
registerRoute(
  ({ url }) => url.pathname.startsWith("/api/"),
  new NetworkFirst({
    cacheName: "api-cache",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 5 * 60, // 5 minutes
      }),
    ],
  })
);

// Images: Cache first
registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: "images",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
      }),
    ],
  })
);

// Fonts: Cache first
registerRoute(
  ({ request }) => request.destination === "font",
  new CacheFirst({
    cacheName: "fonts",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 365 * 24 * 60 * 60, // 1 year
      }),
    ],
  })
);

// Static assets: Stale while revalidate
registerRoute(
  ({ request }) =>
    request.destination === "script" || request.destination === "style",
  new StaleWhileRevalidate({
    cacheName: "static-resources",
  })
);

// ============================================
// Push Notifications
// ============================================

self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};

  const title = data.title || "BrightPath Notification";
  const options = {
    body: data.body || "",
    icon: "/icon-192.png",
    badge: "/badge-72.png",
    data: data.data || {},
    actions: data.actions || [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(clients.openWindow(event.notification.data.url || "/"));
});

// ============================================
// Installation & Activation
// ============================================

self.addEventListener("install", (event) => {
  // console.log("[SW] Service Worker installing...");
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // console.log("[SW] Service Worker activating...");
  event.waitUntil(clients.claim());
});

// console.log("[SW] Service Worker loaded");
