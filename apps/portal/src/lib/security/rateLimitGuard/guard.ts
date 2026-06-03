/**
 * Advanced Rate Limiting Guard
 * Implements multiple rate limiting strategies for different scenarios
 */

import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import type { RateLimitContext, RateLimitResult, RateLimitRule } from "./types";
import { RATE_LIMIT_RULES } from "./rules";

class RateLimitGuard {
  private limiters = new Map<string, RateLimiter>();

  /**
   * Check if request is allowed under rate limit
   */
  async checkRateLimit(
    ruleName: string,
    context: RateLimitContext
  ): Promise<RateLimitResult> {
    const rule = RATE_LIMIT_RULES[ruleName];
    if (!rule) {
      throw new Error(`Rate limit rule '${ruleName}' not found`);
    }

    // Generate unique key for this request
    const key = rule.keyGenerator ? rule.keyGenerator(context) : `${ruleName}:default`;

    // Get or create rate limiter for this key
    let limiter = this.limiters.get(key);
    if (!limiter) {
      limiter = new RateLimiter(key, rule.maxRequests, rule.windowMs);
      this.limiters.set(key, limiter);
    }

    // Check rate limit
    const result = await limiter.isAllowed(key);

    // Handle limit reached
    if (!result.allowed && rule.onLimitReached) {
      rule.onLimitReached(context);
    }

    return {
      allowed: result.allowed,
      remaining: result.remaining,
      resetAt: result.resetAt,
      retryAfter: result.allowed ? undefined : Math.ceil((result.resetAt.getTime() - Date.now()) / 1000),
      rule: ruleName,
    };
  }

  /**
   * Apply rate limit middleware for API endpoints
   */
  createMiddleware(ruleName: string) {
    return async (context: RateLimitContext): Promise<RateLimitResult> => {
      const result = await this.checkRateLimit(ruleName, context);

      if (!result.allowed) {
        prodConsole.warn(`Rate limit exceeded for ${ruleName}`, {
          key: context.userId || context.ip,
          remaining: result.remaining,
          resetAt: result.resetAt,
        });
      }

      return result;
    };
  }

  /**
   * Get rate limit status for a user/key
   */
  async getRateLimitStatus(
    ruleName: string,
    context: RateLimitContext
  ): Promise<{
    remaining: number;
    resetAt: Date;
    total: number;
  }> {
    const rule = RATE_LIMIT_RULES[ruleName];
    if (!rule) {
      throw new Error(`Rate limit rule '${ruleName}' not found`);
    }

    const key = rule.keyGenerator ? rule.keyGenerator(context) : `${ruleName}:default`;
    const limiter = this.limiters.get(key);

    if (!limiter) {
      // No limiter exists yet, so full quota available
      return {
        remaining: rule.maxRequests,
        resetAt: new Date(Date.now() + rule.windowMs),
        total: rule.maxRequests,
      };
    }

    const result = await limiter.isAllowed(key);
    return {
      remaining: result.remaining,
      resetAt: result.resetAt,
      total: rule.maxRequests,
    };
  }

  /**
   * Reset rate limit for a specific key (admin function)
   */
  async resetRateLimit(ruleName: string, context: RateLimitContext): Promise<void> {
    const rule = RATE_LIMIT_RULES[ruleName];
    if (!rule) {
      throw new Error(`Rate limit rule '${ruleName}' not found`);
    }

    const key = rule.keyGenerator ? rule.keyGenerator(context) : `${ruleName}:default`;
    this.limiters.delete(key);

    prodConsole.log(`Rate limit reset for ${ruleName}:${key}`);
  }

  /**
   * Add custom rate limit rule
   */
  addRule(name: string, rule: RateLimitRule): void {
    RATE_LIMIT_RULES[name] = rule;
  }

  /**
   * Get all available rules
   */
  getRules(): Record<string, RateLimitRule> {
    return { ...RATE_LIMIT_RULES };
  }

  /**
   * Clean up expired limiters (memory management)
   */
  cleanupExpiredLimiters(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, limiter] of this.limiters.entries()) {
      // This is a simplified cleanup - in a real implementation,
      // you'd check if the limiter's window has expired
      // For now, we'll clean up limiters older than 2 hours
      const limiterAny = limiter as RateLimiter & { createdAt?: number };
      const limiterAge = now - (limiterAny.createdAt ?? now);
      if (limiterAge > 2 * 60 * 60 * 1000) {
        this.limiters.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      prodConsole.log(`Cleaned up ${cleaned} expired rate limiters`);
    }
  }

  /**
   * Get rate limiting statistics
   */
  getStatistics(): {
    totalLimiters: number;
    activeLimiters: number;
    rules: string[];
  } {
    return {
      totalLimiters: this.limiters.size,
      activeLimiters: this.limiters.size, // Simplified - would need more logic to determine "active"
      rules: Object.keys(RATE_LIMIT_RULES),
    };
  }
}

// Singleton instance
export const rateLimitGuard = new RateLimitGuard();

// Set up periodic cleanup
if (typeof window !== 'undefined') {
  setInterval(() => {
    rateLimitGuard.cleanupExpiredLimiters();
  }, 60 * 60 * 1000); // Clean up every hour
}
