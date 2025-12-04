/**
 * Offline Mode Handler
 * Provides graceful degradation when backend is unavailable
 */

import { useState, useEffect } from "react";
import { toast } from "sonner";

let isOfflineMode = false;
let offlineModeNotified = false;
let connectionCheckInterval: NodeJS.Timeout | null = null;
let successfulPings = 0;

/**
 * Check if the app is in offline mode
 */
export const isOffline = () => isOfflineMode;

/**
 * Enable offline mode
 */
export const enableOfflineMode = () => {
  if (!isOfflineMode) {
    isOfflineMode = true;
    if (!offlineModeNotified) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[Offline Mode] App is running in offline mode');
      });
      toast.warning('Working offline', {
        description: 'Some features may be limited. Changes will sync when connection is restored.',
      });
      offlineModeNotified = true;
    }
  }
};

/**
 * Start a periodic check for connection restoration
 */
const startConnectionCheck = () => {
  if (connectionCheckInterval) return;

  connectionCheckInterval = setInterval(async () => {
    try {
      // Resolve base URL with fallback using PROJECT_ID
      const baseUrl = import.meta.env.VITE_SUPABASE_URL ??
        (import.meta.env.VITE_SUPABASE_PROJECT_ID
          ? `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co`
          : undefined);

      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      if (!baseUrl || !key) {
        return; // Can't check without URL/key
      }

      // Use auth health endpoint for reliable health check
      const response = await fetch(`${baseUrl}/auth/v1/health`, {
        method: 'HEAD',
        headers: {
          'apikey': key,
        },
      });

      if (response.ok) {
        successfulPings++;
        if (successfulPings >= 3) {
          disableOfflineMode();
        }
      } else {
        successfulPings = 0;
      }
    } catch (error) {
      successfulPings = 0;
    }
  }, 15 * 1000); // Check every 15 seconds
};

/**
 * Stop the connection check
 */
const stopConnectionCheck = () => {
  if (connectionCheckInterval) {
    clearInterval(connectionCheckInterval);
    connectionCheckInterval = null;
    successfulPings = 0;
  }
};


/**
 * Disable offline mode
 */
export const disableOfflineMode = () => {
  if (isOfflineMode) {
    isOfflineMode = false;
    stopConnectionCheck();
    import("@/lib/production-logger").then(({ prodConsole }) => {
      prodConsole.log('[Offline Mode] Back online');
    });
    toast.success('Connection restored', {
      description: 'All features are now available.',
    });
    offlineModeNotified = false;
  }
};

/**
 * Handle Supabase errors and enable offline mode if needed
 */
export const handleSupabaseError = (error: unknown): boolean => {
  if (!error) return false;

  // Network errors
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorCode = (error as { code?: string })?.code;
  const isNetworkError =
    errorMessage?.includes('Failed to fetch') ||
    errorMessage?.includes('NetworkError') ||
    errorMessage?.includes('fetch failed') ||
    errorCode === 'ECONNREFUSED' ||
    !navigator.onLine;

  if (isNetworkError) {
    enableOfflineMode();
    startConnectionCheck();
    return true;
  }

  return false;
};

/**
 * Wrap Supabase calls with offline error handling
 */
export const withOfflineHandling = async <T>(
  fn: () => Promise<T>,
  fallback?: T
): Promise<T | null> => {
  try {
    const result = await fn();
    // Only disable offline mode after successful connection check
    // disableOfflineMode();
    return result;
  } catch (error) {
    const isOfflineError = handleSupabaseError(error);
    if (isOfflineError && fallback !== undefined) {
      return fallback;
    }
    throw error;
  }
};

// Listen to online/offline events
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    startConnectionCheck();
  });

  window.addEventListener('offline', () => {
    enableOfflineMode();
    stopConnectionCheck();
  });

  // Check initial state
  if (!navigator.onLine) {
    enableOfflineMode();
  }
}

/**
 * React hook to check online status
 */
export function useIsOnline(): boolean {
  const [isOnline, setIsOnline] = useState(navigator.onLine && !isOfflineMode);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Check periodically for offline mode changes
    const interval = setInterval(() => {
      setIsOnline(navigator.onLine && !isOfflineMode);
    }, 1000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, []);

  return isOnline;
}
