/**
 * Offline Mode Handler
 * Provides graceful degradation when backend is unavailable
 */

import { toast } from "sonner";

let isOfflineMode = false;
let offlineModeNotified = false;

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
 * Disable offline mode
 */
export const disableOfflineMode = () => {
  if (isOfflineMode) {
    isOfflineMode = false;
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
    disableOfflineMode();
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
    disableOfflineMode();
  });

  window.addEventListener('offline', () => {
    enableOfflineMode();
  });

  // Check initial state
  if (!navigator.onLine) {
    enableOfflineMode();
  }
}
