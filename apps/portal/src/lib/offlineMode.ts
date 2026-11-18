/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * Offline Mode Handler
 * Provides graceful degradation when backend is unavailable.
 *
 * NOTE: This is the connectivity detection and online/offline state module.
 * It is the canonical location for isOffline(), enableOfflineMode(),
 * disableOfflineMode(), handleSupabaseError(), and the useIsOnline() React hook.
 * It is intentionally separate from the storage/queue modules in src/lib/offline/.
 * Widely used: supabase client, error-recovery,
 * and the OfflineIndicator component all import from this file.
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
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn('[Offline Mode] App is running in offline mode');
        })
        .catch(() => {
          // logger chunk failed to load; the user-facing toast below still reports the state
        });
      // Feature 39 FR-002 (LB-18): the portal is online-only; never promise a sync.
      toast.warning('You are offline', {
        description: 'Nothing was saved. Unsaved input on this device will be lost.',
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

  const pingConnection = async () => {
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
      // NOTE: Use GET, not HEAD — Supabase returns 405 Method Not Allowed for HEAD requests
      const response = await fetch(`${baseUrl}/auth/v1/health`, {
        method: 'GET',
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
    } catch {
      successfulPings = 0;
    }
  };

  connectionCheckInterval = setInterval(() => {
    void pingConnection(); // pingConnection catches its own errors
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
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.log('[Offline Mode] Back online');
      })
      .catch(() => {
        // logger chunk failed to load; the user-facing toast below still reports the state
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

  // Only treat genuine network failures as offline indicators.
  // HTTP error responses (403, 404, 500 etc.) mean the connection works
  // but the specific request failed — this is NOT an offline scenario.
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorCode = (error as { code?: string })?.code;

  // Check if browser reports truly offline first
  if (!navigator.onLine) {
    enableOfflineMode();
    startConnectionCheck();
    return true;
  }

  // Only trigger offline for genuine network failures
  // "Failed to fetch" can be caused by CORS preflight failures (e.g. 404 on
  // a Supabase Edge Function that doesn't exist). We check navigator.onLine
  // above to distinguish real offline from CORS/endpoint issues.
  const isTrueNetworkError =
    errorCode === 'ECONNREFUSED' ||
    (errorMessage?.includes('NetworkError') && !navigator.onLine);

  if (isTrueNetworkError) {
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

// Listen to online/offline events (with idempotency guard)
let offlineModeListenersRegistered = false;
if (typeof window !== 'undefined' && !offlineModeListenersRegistered) {
  offlineModeListenersRegistered = true;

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

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}
