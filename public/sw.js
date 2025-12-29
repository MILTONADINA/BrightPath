//  Vite PWA Service Worker
// This file is intentionally minimal for development
// The production build will generate a full-featured service worker

self.addEventListener('install', (event) => {
  console.log('[SW] Service Worker installing (dev mode)');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Service Worker activating (dev mode)');
  event.waitUntil(clients.claim());
});

// Note: No fetch handler in dev mode - this prevents:
// 1. MIME type issues during development
// 2. Unnecessary overhead during navigation
// Production build generates a proper fetch handler with caching
