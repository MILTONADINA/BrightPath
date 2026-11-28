/**
 * Client-side rate limiting courtesy (sliding window). The backend throttles
 * for real; the records are plain in-memory counts and timestamps
 * (rate-limit-store.ts), never persisted or "encrypted" (gate [75]).
 */

import { readSlidingWindow, removeRateLimitRecord, writeRateLimitRecord } from './rate-limit-store';
import { getConfig } from './config';

export class RateLimiter {
  private keyPrefix: string;
  private maxRequests: number;
  private windowMs: number;

  constructor(
    keyPrefix: string,
    maxRequests?: number,
    windowMs?: number
  ) {
    const config = getConfig();
    this.keyPrefix = `rate_limit_${keyPrefix}`;
    this.maxRequests = maxRequests ?? config.rateLimit.maxRequests;
    this.windowMs = windowMs ?? config.rateLimit.windowMs;
  }

  async isAllowed(identifier: string): Promise<{
    allowed: boolean;
    remaining: number;
    resetAt: Date;
  }> {
    const key = `${this.keyPrefix}_${identifier}`;
    const now = Date.now();

    // Get existing record
    const record = readSlidingWindow(key);

    // If no record or window expired, allow and create new record
    if (!record || now - record.lastReset > this.windowMs) {
      writeRateLimitRecord(key, { requests: [now], lastReset: now }, this.windowMs);

      return {
        allowed: true,
        remaining: this.maxRequests - 1,
        resetAt: new Date(now + this.windowMs),
      };
    }

    // Filter out old requests outside the window
    const validRequests = record.requests.filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    // Check if limit exceeded
    if (validRequests.length >= this.maxRequests) {
      const oldestRequest = Math.min(...validRequests);
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(oldestRequest + this.windowMs),
      };
    }

    // Add new request
    validRequests.push(now);
    writeRateLimitRecord(key, { requests: validRequests, lastReset: record.lastReset }, this.windowMs);

    return {
      allowed: true,
      remaining: this.maxRequests - validRequests.length,
      resetAt: new Date(record.lastReset + this.windowMs),
    };
  }

  async reset(identifier: string): Promise<void> {
    const key = `${this.keyPrefix}_${identifier}`;
    removeRateLimitRecord(key);
  }

  async getRemainingAttempts(identifier: string): Promise<number> {
    const key = `${this.keyPrefix}_${identifier}`;
    const now = Date.now();
    const record = readSlidingWindow(key);

    if (!record || now - record.lastReset > this.windowMs) {
      return this.maxRequests;
    }

    const validRequests = record.requests.filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    return Math.max(0, this.maxRequests - validRequests.length);
  }
}

// Pre-configured rate limiters for common operations
export const loginRateLimiter = new RateLimiter('login', 5, 900000); // 5 attempts per 15 minutes
export const paymentRateLimiter = new RateLimiter('payment', getConfig().rateLimit.paymentMaxRequests, getConfig().rateLimit.paymentWindowMs);
export const apiRateLimiter = new RateLimiter('api', getConfig().rateLimit.maxRequests, getConfig().rateLimit.windowMs);
