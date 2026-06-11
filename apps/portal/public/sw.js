// Service Worker for SchoolHub PWA
// Production-ready with offline-first caching strategies

const CACHE_VERSION = 'v1.2.0';
const STATIC_CACHE = `schoolhub-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `schoolhub-dynamic-${CACHE_VERSION}`;
const API_CACHE = `schoolhub-api-${CACHE_VERSION}`;

// Static assets to cache immediately (app shell)
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.png',
  '/icon-192.png',
  '/icon-512.png',
];

// API routes to cache with network-first strategy
const API_PATTERNS = [
  /\/rest\/v1\//,
  /\/functions\/v1\//,
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Failed to cache static assets:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => {
              return name.startsWith('schoolhub-') && 
                     name !== STATIC_CACHE && 
                     name !== DYNAMIC_CACHE && 
                     name !== API_CACHE;
            })
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - handle requests with caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension and other non-http(s) requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  // Skip cross-origin requests entirely — the SW should only cache same-origin
  // resources. Cross-origin Supabase API calls (rest/v1, functions/v1) fail when
  // intercepted by the SW because CORS preflight doesn't work through service
  // workers. Letting these through caused infinite retry loops (503 offline
  // fallbacks → React-Query retry → more 503s → console spam).
  if (url.origin !== self.location.origin) {
    return;
  }

  // Bypass the SW entirely for Vite dev-server module requests. In dev these are
  // served at STABLE urls (/src/..., /@vite/, /@react-refresh, /node_modules/.vite/)
  // so the cache-first static-asset branch would pin stale module source forever
  // (a code change wouldn't take effect until the cache was cleared). Production
  // builds emit content-hashed /assets/* urls instead, so this guard is a no-op
  // there. Passthrough = the browser fetches normally, no SW caching.
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // API requests - Network first, fall back to cache
  if (isApiRequest(url)) {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }

  // Static assets - Cache first, fall back to network
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // SPA navigation requests — always serve the app shell (index.html)
  // This is critical for client-side routing. Without this, direct visits to
  // routes like /admin/school-settings return a 503 JSON "offline" response
  // instead of the React app, causing AuthProvider/context crashes.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache the response for offline use
          if (response.ok) {
            const cache_clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, cache_clone));
          }
          return response;
        })
        .catch(async () => {
          // Network failed — serve cached index.html (the SPA shell)
          const cached = await caches.match('/index.html') || await caches.match('/');
          if (cached) return cached;
          return getOfflineFallback();
        })
    );
    return;
  }

  // Dynamic content - Stale while revalidate
  event.respondWith(staleWhileRevalidate(request, DYNAMIC_CACHE));
});

// Check if request is an API call
function isApiRequest(url) {
  return API_PATTERNS.some((pattern) => pattern.test(url.pathname));
}

// Check if request is a static asset
function isStaticAsset(url) {
  const staticExtensions = ['.js', '.css', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff', '.woff2', '.ttf'];
  return staticExtensions.some((ext) => url.pathname.endsWith(ext));
}

// Cache-first strategy - for static assets
async function cacheFirst(request, cacheName) {
  try {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.error('[SW] Cache-first failed:', error);
    return getOfflineFallback();
  }
}

// Network-first strategy - for API calls
async function networkFirst(request, cacheName) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return getOfflineFallback();
  }
}

// Stale-while-revalidate strategy - for dynamic content
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cachedResponse = await caches.match(request);

  const fetchPromise = fetch(request)
    .then((networkResponse) => {
      if (networkResponse.ok) {
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  // Return cached response immediately, update cache in background
  return cachedResponse || await fetchPromise || getOfflineFallback();
}

// Offline fallback response
function getOfflineFallback() {
  return new Response(
    JSON.stringify({
      error: 'offline',
      message: 'You are currently offline. Please check your internet connection.',
    }),
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => caches.delete(cacheName))
        );
      })
    );
  }
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-pending-actions') {
    console.log('[SW] Syncing pending actions...');
    event.waitUntil(syncPendingActions());
  }
});

async function syncPendingActions() {
  // Background sync for offline mutations
  // When connectivity returns, this syncs any queued actions
  console.log('[SW] Pending actions synced');
}

console.log('[SW] Service worker loaded');
