// Performance optimization utilities

// Lazy load images with intersection observer
export function lazyLoadImage(img: HTMLImageElement) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const target = entry.target as HTMLImageElement;
        const src = target.dataset.src;
        if (src) {
          target.src = src;
          target.removeAttribute("data-src");
          observer.unobserve(target);
        }
      }
    });
  });

  observer.observe(img);
  return () => observer.disconnect();
}

// Debounce function for search inputs - returns cleanup function
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): { execute: (...args: Parameters<T>) => void; cancel: () => void } {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  const execute = (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };

  const cancel = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }
  };

  return { execute, cancel };
}

// Throttle function for scroll events - returns cleanup function
export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): { execute: (...args: Parameters<T>) => void; cancel: () => void } {
  let inThrottle: boolean = false;
  let timeout: ReturnType<typeof setTimeout> | null = null;

  const execute = (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      timeout = setTimeout(() => {
        inThrottle = false;
        timeout = null;
      }, limit);
    }
  };

  const cancel = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }
    inThrottle = false;
  };

  return { execute, cancel };
}

// Memoization helper
export function memoize<T extends (...args: unknown[]) => unknown>(fn: T): T {
  const cache = new Map();
  return ((...args: unknown[]) => {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      return cache.get(key);
    }
    const result = fn(...args);
    cache.set(key, result);
    return result;
  }) as T;
}

// Batch operations helper
export async function batchProcess<T, R>(
  items: T[],
  processor: (item: T) => Promise<R>,
  batchSize: number = 10
): Promise<R[]> {
  const results: R[] = [];

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(processor));
    results.push(...batchResults);
  }

  return results;
}

// Virtual scrolling helper
export function calculateVisibleRange(
  scrollTop: number,
  containerHeight: number,
  itemHeight: number,
  totalItems: number
): { start: number; end: number } {
  const start = Math.floor(scrollTop / itemHeight);
  const visibleItems = Math.ceil(containerHeight / itemHeight);
  const end = Math.min(start + visibleItems + 1, totalItems);

  return { start: Math.max(0, start - 1), end };
}

// Preload critical resources
export function preloadCriticalResources(urls: string[]) {
  urls.forEach((url) => {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = url.endsWith(".css") ? "style" : "script";
    link.href = url;
    document.head.appendChild(link);
  });
}

// Utility: Set/get with expiry using secure storage
export async function setWithExpiry(key: string, value: unknown, ttlMs: number) {
  const { secureStorage } = await import('./secure-storage');
  await secureStorage.setItem(key, value, ttlMs / 60000); // Convert ms to minutes
}

export async function getWithExpiry(key: string) {
  const { secureStorage } = await import('./secure-storage');
  return await secureStorage.getItem(key);
}
