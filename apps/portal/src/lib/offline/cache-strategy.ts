/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Service Worker Cache Strategy Configuration
 * Defines caching strategies for different resource types
 */

export interface CacheStrategy {
  cacheName: string;
  maxEntries?: number;
  maxAgeSeconds?: number;
}

export const CACHE_STRATEGIES = {
  // Static assets - long-term cache
  static: {
    cacheName: 'static-assets-v1',
    maxEntries: 100,
    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
  },

  // API responses - short-term cache
  api: {
    cacheName: 'api-responses-v1',
    maxEntries: 50,
    maxAgeSeconds: 60 * 5, // 5 minutes
  },

  // Images - medium-term cache
  images: {
    cacheName: 'images-v1',
    maxEntries: 100,
    maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
  },

  // Fonts - long-term cache
  fonts: {
    cacheName: 'fonts-v1',
    maxEntries: 30,
    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
  },

  // User data - network first with fallback
  userData: {
    cacheName: 'user-data-v1',
    maxEntries: 20,
    maxAgeSeconds: 60 * 60, // 1 hour
  },
} as const;

/**
 * Network timeout for offline fallback
 */
export const NETWORK_TIMEOUT = 3000; // 3 seconds

/**
 * Resources to precache on service worker install
 */
export const PRECACHE_URLS = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

/**
 * Check if URL should be cached
 */
export function shouldCache(url: string): boolean {
  const urlObj = new URL(url);

  // Don't cache external URLs
  if (urlObj.origin !== location.origin) return false;

  // Don't cache auth endpoints
  if (urlObj.pathname.includes('/auth/')) return false;

  // Don't cache admin endpoints
  if (urlObj.pathname.includes('/admin/')) return false;

  return true;
}

/**
 * Get appropriate cache strategy for URL
 */
export function getCacheStrategy(url: string): CacheStrategy {
  const urlObj = new URL(url);

  // API endpoints
  if (urlObj.pathname.startsWith('/api/') || urlObj.hostname.includes('supabase')) {
    return CACHE_STRATEGIES.api;
  }

  // Images
  if (/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(urlObj.pathname)) {
    return CACHE_STRATEGIES.images;
  }

  // Fonts
  if (/\.(woff|woff2|ttf|otf)$/i.test(urlObj.pathname)) {
    return CACHE_STRATEGIES.fonts;
  }

  // Static assets
  if (/\.(js|css|ico)$/i.test(urlObj.pathname)) {
    return CACHE_STRATEGIES.static;
  }

  // User-specific data
  if (urlObj.pathname.includes('/profile/') || urlObj.pathname.includes('/dashboard/')) {
    return CACHE_STRATEGIES.userData;
  }

  // Default
  return CACHE_STRATEGIES.api;
}

/**
 * Stale-while-revalidate strategy
 */
export async function staleWhileRevalidate(
  request: Request,
  cache: Cache,
  _strategy: CacheStrategy
): Promise<Response> {
  const cachedResponse = await cache.match(request);

  const fetchPromise = fetch(request).then(async (response) => {
    if (response.ok && shouldCache(request.url)) {
      await cache.put(request, response.clone());
    }
    return response;
  });

  return cachedResponse || fetchPromise;
}

/**
 * Network first with cache fallback
 */
export async function networkFirst(
  request: Request,
  cache: Cache,
  _strategy: CacheStrategy
): Promise<Response> {
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), NETWORK_TIMEOUT)
      ),
    ]);

    if (response.ok && shouldCache(request.url)) {
      await cache.put(request, response.clone());
    }

    return response;
  } catch (error) {
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    // Return offline page for navigation requests
    if (request.mode === 'navigate') {
      const offlineResponse = await cache.match('/offline.html');
      if (offlineResponse) return offlineResponse;
    }

    throw error;
  }
}

/**
 * Cache first with network fallback
 */
export async function cacheFirst(
  request: Request,
  cache: Cache,
  _strategy: CacheStrategy
): Promise<Response> {
  const cachedResponse = await cache.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  const response = await fetch(request);
  if (response.ok && shouldCache(request.url)) {
    await cache.put(request, response.clone());
  }

  return response;
}
