/**
 * Client-side rate limiter: prevents excessive API calls and improves UX.
 * A courtesy only (the backend throttles for real); the records are plain
 * in-memory counts and reset times (rate-limit-store.ts), never persisted or
 * "encrypted" (gate [75]).
 */

import {
  clearRateLimitRecords,
  readFixedWindow,
  removeRateLimitRecord,
  writeRateLimitRecord,
} from './rate-limit-store';
import { getConfig } from './config';

class ClientRateLimiter {
  private storageKey = 'rate_limit_';

  /**
   * Check if action is allowed under rate limit
   * @param key Unique key for the action (e.g., 'login', 'api_call')
   * @param maxRequests Maximum requests allowed
   * @param windowMs Time window in milliseconds
   */
  async isAllowed(key: string, maxRequests?: number, windowMs?: number): Promise<boolean> {
    const config = getConfig();
    const limit = maxRequests || config.rateLimit.maxRequests;
    const window = windowMs || config.rateLimit.windowMs;

    const storageKey = `${this.storageKey}${key}`;
    const now = Date.now();
    
    const record = readFixedWindow(storageKey);

    // No record or expired window
    if (!record || now >= record.resetAt) {
      writeRateLimitRecord(storageKey, { count: 1, resetAt: now + window }, window);
      return true;
    }

    // Under limit
    if (record.count < limit) {
      writeRateLimitRecord(
        storageKey,
        { count: record.count + 1, resetAt: record.resetAt },
        record.resetAt - now
      );
      return true;
    }

    // Rate limit exceeded
    return false;
  }

  /**
   * Get remaining requests for a key
   */
  async getRemaining(key: string, maxRequests?: number): Promise<number> {
    const config = getConfig();
    const limit = maxRequests || config.rateLimit.maxRequests;
    
    const record = readFixedWindow(`${this.storageKey}${key}`);

    if (!record || Date.now() >= record.resetAt) {
      return limit;
    }

    return Math.max(0, limit - record.count);
  }

  /**
   * Get time until rate limit resets (in ms)
   */
  async getResetTime(key: string): Promise<number> {
    const record = readFixedWindow(`${this.storageKey}${key}`);

    if (!record) {
      return 0;
    }

    return Math.max(0, record.resetAt - Date.now());
  }

  /**
   * Reset rate limit for a specific key
   */
  async reset(key: string): Promise<void> {
    removeRateLimitRecord(`${this.storageKey}${key}`);
  }

  /**
   * Clear all rate limits (only clears rate limit keys)
   */
  async clearAll(): Promise<void> {
    // Only clear rate limit keys, not all storage
    clearRateLimitRecords(this.storageKey);
  }
}

export const rateLimiter = new ClientRateLimiter();
