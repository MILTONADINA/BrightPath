/**
 * Client-side rate limiter
 * Prevents excessive API calls and improves UX
 */

import { secureStorage } from './secure-storage';
import { getConfig } from './config';

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

class ClientRateLimiter {
  private storageKey = 'rate_limit_';

  /**
   * Check if action is allowed under rate limit
   * @param key Unique key for the action (e.g., 'login', 'api_call')
   * @param maxRequests Maximum requests allowed
   * @param windowMs Time window in milliseconds
   */
  isAllowed(key: string, maxRequests?: number, windowMs?: number): boolean {
    const config = getConfig();
    const limit = maxRequests || config.rateLimit.maxRequests;
    const window = windowMs || config.rateLimit.windowMs;

    const storageKey = `${this.storageKey}${key}`;
    const now = Date.now();
    
    const record = secureStorage.getItem<RateLimitRecord>(storageKey);

    // No record or expired window
    if (!record || now >= record.resetAt) {
      secureStorage.setItem(
        storageKey,
        { count: 1, resetAt: now + window },
        Math.ceil(window / 60000) // Convert to minutes for TTL
      );
      return true;
    }

    // Under limit
    if (record.count < limit) {
      secureStorage.setItem(
        storageKey,
        { count: record.count + 1, resetAt: record.resetAt },
        Math.ceil((record.resetAt - now) / 60000)
      );
      return true;
    }

    // Rate limit exceeded
    return false;
  }

  /**
   * Get remaining requests for a key
   */
  getRemaining(key: string, maxRequests?: number): number {
    const config = getConfig();
    const limit = maxRequests || config.rateLimit.maxRequests;
    
    const storageKey = `${this.storageKey}${key}`;
    const record = secureStorage.getItem<RateLimitRecord>(storageKey);

    if (!record || Date.now() >= record.resetAt) {
      return limit;
    }

    return Math.max(0, limit - record.count);
  }

  /**
   * Get time until rate limit resets (in ms)
   */
  getResetTime(key: string): number {
    const storageKey = `${this.storageKey}${key}`;
    const record = secureStorage.getItem<RateLimitRecord>(storageKey);

    if (!record) {
      return 0;
    }

    return Math.max(0, record.resetAt - Date.now());
  }

  /**
   * Reset rate limit for a specific key
   */
  reset(key: string): void {
    const storageKey = `${this.storageKey}${key}`;
    secureStorage.removeItem(storageKey);
  }

  /**
   * Clear all rate limits
   */
  clearAll(): void {
    // Note: This clears all secure storage, use with caution
    // In production, you'd want to iterate through specific keys
    secureStorage.clear();
  }
}

export const rateLimiter = new ClientRateLimiter();
