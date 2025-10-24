/**
 * Lazy loading with automatic retry on chunk load failure
 * Handles cases where chunk files are no longer available after deployment
 */

import { ComponentType, lazy } from 'react';

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

/**
 * Enhanced lazy loading that retries on chunk load failure
 * and reloads the page if all retries fail (to get fresh chunk names)
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  componentImport: () => Promise<{ default: T }>,
  componentName?: string
) {
  return lazy(async () => {
    const pageHasAlreadyBeenForceRefreshed = JSON.parse(
      window.sessionStorage.getItem('page-has-been-force-refreshed') || 'false'
    );

    try {
      const component = await componentImport();
      window.sessionStorage.setItem('page-has-been-force-refreshed', 'false');
      return component;
    } catch (error) {
      // If chunk loading fails and we haven't refreshed yet, reload the page
      // This gets the fresh HTML with correct chunk names after deployment
      if (!pageHasAlreadyBeenForceRefreshed) {
        console.warn(
          `[lazyWithRetry] Chunk load failed for ${componentName || 'component'}, reloading page to get fresh chunks`,
          error
        );
        window.sessionStorage.setItem('page-has-been-force-refreshed', 'true');
        window.location.reload();
        // Return a never-resolving promise to prevent React from rendering
        return new Promise(() => {});
      }

      // If we've already refreshed once, retry with exponential backoff
      console.error(
        `[lazyWithRetry] Chunk load failed after page refresh for ${componentName || 'component'}`,
        error
      );

      for (let i = 0; i < MAX_RETRIES; i++) {
        try {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY * (i + 1)));
          return await componentImport();
        } catch (retryError) {
          console.warn(`[lazyWithRetry] Retry ${i + 1}/${MAX_RETRIES} failed`, retryError);
        }
      }

      // All retries failed
      throw error;
    }
  });
}
