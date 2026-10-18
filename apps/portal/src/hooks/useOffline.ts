import { useState, useEffect } from 'react';
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
import { offlineQueue } from '@/lib/offline/queue-manager';
import { prodConsole } from "@/lib/production-logger";

interface NetworkConnection extends EventTarget {
    effectiveType?: string;
    addEventListener(type: 'change', listener: () => void): void;
    removeEventListener(type: 'change', listener: () => void): void;
}

interface NavigatorWithConnection extends Navigator {
    connection?: NetworkConnection;
    mozConnection?: NetworkConnection;
    webkitConnection?: NetworkConnection;
}

/**
 * Hook to track online/offline status
 */
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Update pending count
    const updatePendingCount = async () => {
      try {
        const count = await offlineQueue.getPendingCount();
        setPendingRequests(count);
      } catch (error) {
        prodConsole.error('Failed to read pending offline request count:', error);
      }
    };

    void updatePendingCount(); // updatePendingCount catches its own errors
    const interval = setInterval(() => {
      void updatePendingCount(); // updatePendingCount catches its own errors
    }, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  return { isOnline, pendingRequests };
}

/**
 * Hook to make offline-capable requests
 */
export function useOfflineRequest() {
  const { isOnline } = useNetworkStatus();

  return async <T = unknown>(
    url: string,
    options?: RequestInit
  ): Promise<T | null> => {
    if (isOnline) {
      // Online - make request directly
      try {
        const response = await fetch(url, options);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        prodConsole.error('Request failed:', error);
        // Queue for retry
        await offlineQueue.addRequest(url, options);
        return null;
      }
    } else {
      // Offline - queue request
      await offlineQueue.addRequest(url, options);

      // Try to return cached data if available
      const cached = await offlineQueue.getCachedData<T>(url);
      return cached;
    }
  };
}

/**
 * Hook to cache data with TTL
 */
export function useCachedData<T = unknown>(key: string, ttlSeconds: number = 3600) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCached = async () => {
      try {
        const cached = await offlineQueue.getCachedData<T>(key);
        setData(cached);
      } catch (error) {
        prodConsole.error('Failed to load cached data:', error);
      } finally {
        setLoading(false);
      }
    };
    void loadCached(); // loadCached catches its own errors
  }, [key]);

  const updateCache = async (newData: T) => {
    await offlineQueue.cacheData(key, newData, ttlSeconds);
    setData(newData);
  };

  return { data, loading, updateCache };
}

/**
 * Detect network quality (slow/fast)
 */
export function useNetworkQuality() {
  const [quality, setQuality] = useState<'slow' | 'fast' | 'unknown'>('unknown');

  useEffect(() => {
    const nav = navigator as NavigatorWithConnection;
    const connection = nav.connection || nav.mozConnection || nav.webkitConnection;

    if (!connection) return;

    const updateQuality = () => {
      const effectiveType = connection.effectiveType;
      if (effectiveType === '4g') {
        setQuality('fast');
      } else if (effectiveType === '3g' || effectiveType === '2g' || effectiveType === 'slow-2g') {
        setQuality('slow');
      } else {
        setQuality('unknown');
      }
    };

    updateQuality();
    connection.addEventListener('change', updateQuality);

    return () => connection.removeEventListener('change', updateQuality);
  }, []);

  return quality;
}
