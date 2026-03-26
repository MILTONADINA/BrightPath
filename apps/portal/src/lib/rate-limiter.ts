/**
 * Rate limiting utility using secure storage
 * Prevents abuse of API endpoints and operations
 */

import { secureStorage } from './secure-storage';
import { getConfig } from './config';

interface RateLimitRecord {
  requests: number[];
  lastReset: number;
}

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
    const record = await secureStorage.getItem<RateLimitRecord>(key);

    // If no record or window expired, allow and create new record
    if (!record || now - record.lastReset > this.windowMs) {
      await secureStorage.setItem(
        key,
        {
          requests: [now],
          lastReset: now,
        },
        this.windowMs / 60000 // Convert to minutes for TTL
      );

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
    await secureStorage.setItem(
      key,
      {
        requests: validRequests,
        lastReset: record.lastReset,
      },
      this.windowMs / 60000
    );

    return {
      allowed: true,
      remaining: this.maxRequests - validRequests.length,
      resetAt: new Date(record.lastReset + this.windowMs),
    };
  }

  async reset(identifier: string): Promise<void> {
    const key = `${this.keyPrefix}_${identifier}`;
    await secureStorage.removeItem(key);
  }

  async getRemainingAttempts(identifier: string): Promise<number> {
    const key = `${this.keyPrefix}_${identifier}`;
    const now = Date.now();
    const record = await secureStorage.getItem<RateLimitRecord>(key);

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
