/**
 * Tests for src/lib/offline/cache-strategy.ts
 * Pure utility module — tested directly without mocks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  CACHE_STRATEGIES,
  NETWORK_TIMEOUT,
  PRECACHE_URLS,
  shouldCache,
  getCacheStrategy,
  staleWhileRevalidate,
  networkFirst,
  cacheFirst,
} from '@/lib/offline/cache-strategy';

// ------------------------------------------------------------------ constants
describe('CACHE_STRATEGIES', () => {
  it('has static, api, images, fonts, userData keys', () => {
    expect(CACHE_STRATEGIES).toHaveProperty('static');
    expect(CACHE_STRATEGIES).toHaveProperty('api');
    expect(CACHE_STRATEGIES).toHaveProperty('images');
    expect(CACHE_STRATEGIES).toHaveProperty('fonts');
    expect(CACHE_STRATEGIES).toHaveProperty('userData');
  });

  it('static strategy has longest maxAgeSeconds (>= 1 year)', () => {
    expect(CACHE_STRATEGIES.static.maxAgeSeconds).toBeGreaterThanOrEqual(60 * 60 * 24 * 365);
  });

  it('api strategy has shorter maxAgeSeconds than static', () => {
    expect(CACHE_STRATEGIES.api.maxAgeSeconds!).toBeLessThan(CACHE_STRATEGIES.static.maxAgeSeconds!);
  });

  it('every strategy has a cacheName', () => {
    for (const [, strategy] of Object.entries(CACHE_STRATEGIES)) {
      expect(typeof strategy.cacheName).toBe('string');
    }
  });
});

describe('NETWORK_TIMEOUT', () => {
  it('is a positive number', () => {
    expect(typeof NETWORK_TIMEOUT).toBe('number');
    expect(NETWORK_TIMEOUT).toBeGreaterThan(0);
  });
});

describe('PRECACHE_URLS', () => {
  it('includes "/" and "/offline.html"', () => {
    expect(PRECACHE_URLS).toContain('/');
    expect(PRECACHE_URLS).toContain('/offline.html');
  });
});

// ------------------------------------------------------------------ shouldCache
describe('shouldCache', () => {
  const origin = 'http://localhost';

  beforeEach(() => {
    // Stub location.origin
    Object.defineProperty(window, 'location', {
      value: { origin },
      writable: true,
      configurable: true,
    });
  });

  it('returns true for a same-origin page URL', () => {
    expect(shouldCache(`${origin}/students`)).toBe(true);
  });

  it('returns false for external URLs', () => {
    expect(shouldCache('https://external.example.com/api')).toBe(false);
  });

  it('returns false for auth endpoints', () => {
    expect(shouldCache(`${origin}/auth/login`)).toBe(false);
  });

  it('returns false for admin endpoints', () => {
    expect(shouldCache(`${origin}/admin/tenants`)).toBe(false);
  });

  it('returns true for regular portal routes', () => {
    expect(shouldCache(`${origin}/portal/reports`)).toBe(true);
  });
});

// ------------------------------------------------------------------ getCacheStrategy
describe('getCacheStrategy', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost' },
      writable: true,
      configurable: true,
    });
  });

  it('returns api strategy for /api/ paths', () => {
    const strategy = getCacheStrategy('http://localhost/api/students');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.api.cacheName);
  });

  it('returns images strategy for .png files', () => {
    const strategy = getCacheStrategy('http://localhost/assets/logo.png');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.images.cacheName);
  });

  it('returns images strategy for .jpg files', () => {
    const strategy = getCacheStrategy('http://localhost/photo.jpg');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.images.cacheName);
  });

  it('returns fonts strategy for .woff2 files', () => {
    const strategy = getCacheStrategy('http://localhost/fonts/Inter.woff2');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.fonts.cacheName);
  });

  it('returns static strategy for .js files', () => {
    const strategy = getCacheStrategy('http://localhost/app.js');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.static.cacheName);
  });

  it('returns static strategy for .css files', () => {
    const strategy = getCacheStrategy('http://localhost/styles.css');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.static.cacheName);
  });

  it('returns userData strategy for /profile/ paths', () => {
    const strategy = getCacheStrategy('http://localhost/profile/settings');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.userData.cacheName);
  });

  it('falls back to api strategy for unknown paths', () => {
    const strategy = getCacheStrategy('http://localhost/unknown/path');
    expect(strategy.cacheName).toBe(CACHE_STRATEGIES.api.cacheName);
  });
});

// ------------------------------------------------------------------ staleWhileRevalidate
describe('staleWhileRevalidate', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('returns cached response immediately when cache hit', async () => {
    // `staleWhileRevalidate` triggers a background fetch to revalidate even
    // on cache-hit. Without a stubbed `fetch`, the real one fires against
    // http://localhost/data and rejects with ECONNREFUSED in CI (no server
    // running). That rejection leaks as an unhandled promise rejection and
    // fails the whole Vitest run. Stub before invoking to keep the background
    // fetch synchronous + harmless.
    const cachedResponse = new Response('cached', { status: 200 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('fresh', { status: 200 })));
    const mockCache = {
      match: vi.fn().mockResolvedValue(cachedResponse),
      put: vi.fn().mockResolvedValue(undefined),
    } as unknown as Cache;

    const request = new Request('http://localhost/data');
    const result = await staleWhileRevalidate(request, mockCache, CACHE_STRATEGIES.api);
    expect(result).toBe(cachedResponse);
  });

  it('fetches from network when no cache hit', async () => {
    const networkResponse = new Response('fresh', { status: 200 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(networkResponse));

    const mockCache = {
      match: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
    } as unknown as Cache;

    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost' },
      writable: true,
      configurable: true,
    });

    const request = new Request('http://localhost/data');
    const result = await staleWhileRevalidate(request, mockCache, CACHE_STRATEGIES.api);
    expect(await result.text()).toBe('fresh');
  });
});

// ------------------------------------------------------------------ networkFirst
describe('networkFirst', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('returns network response on success', async () => {
    const networkResponse = new Response('network', { status: 200 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(networkResponse));

    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost' },
      writable: true,
      configurable: true,
    });

    const mockCache = {
      match: vi.fn(),
      put: vi.fn().mockResolvedValue(undefined),
    } as unknown as Cache;

    const request = new Request('http://localhost/data');
    const result = await networkFirst(request, mockCache, CACHE_STRATEGIES.api);
    expect(result).toBe(networkResponse);
  });

  it('falls back to cache on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const cachedResponse = new Response('cached', { status: 200 });
    const mockCache = {
      match: vi.fn().mockResolvedValue(cachedResponse),
      put: vi.fn(),
    } as unknown as Cache;

    const request = new Request('http://localhost/data');
    const result = await networkFirst(request, mockCache, CACHE_STRATEGIES.api);
    expect(result).toBe(cachedResponse);
  });

  it('throws when no cache fallback on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const mockCache = {
      match: vi.fn().mockResolvedValue(undefined),
      put: vi.fn(),
    } as unknown as Cache;

    const request = new Request('http://localhost/data');
    await expect(networkFirst(request, mockCache, CACHE_STRATEGIES.api)).rejects.toThrow();
  });
});

// ------------------------------------------------------------------ cacheFirst
describe('cacheFirst', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('returns cached response without hitting network', async () => {
    const cachedResponse = new Response('cached', { status: 200 });
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
    const mockCache = {
      match: vi.fn().mockResolvedValue(cachedResponse),
      put: vi.fn(),
    } as unknown as Cache;

    const request = new Request('http://localhost/static/app.js');
    const result = await cacheFirst(request, mockCache, CACHE_STRATEGIES.static);
    expect(result).toBe(cachedResponse);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('fetches from network when cache miss', async () => {
    const networkResponse = new Response('network', { status: 200 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(networkResponse));

    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost' },
      writable: true,
      configurable: true,
    });

    const mockCache = {
      match: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
    } as unknown as Cache;

    const request = new Request('http://localhost/static/app.js');
    const result = await cacheFirst(request, mockCache, CACHE_STRATEGIES.static);
    expect(result).toBe(networkResponse);
  });
});
