/**
 * Advanced Rate Limiting Guard
 * Implements multiple rate limiting strategies for different scenarios
 */

import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "@/lib/monitoring/errorReporting";

export interface RateLimitRule {
  name: string;
  maxRequests: number;
  windowMs: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (context: RateLimitContext) => string;
  onLimitReached?: (context: RateLimitContext) => void;
}

export interface RateLimitContext {
  userId?: string;
  tenantId?: string;
  ip?: string;
  userAgent?: string;
  endpoint?: string;
  method?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfter?: number;
  rule: string;
}

// Pre-defined rate limiting rules for different scenarios
const RATE_LIMIT_RULES: Record<string, RateLimitRule> = {
  // Authentication attempts
  login: {
    name: 'login',
    maxRequests: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    keyGenerator: (ctx) => `login:${ctx.ip || 'unknown'}`,
    onLimitReached: (ctx) => {
      prodConsole.warn('Login rate limit exceeded', { ip: ctx.ip, userAgent: ctx.userAgent });
      errorReporter.reportError(
        new Error('Suspicious login activity detected'),
        {
          severity: 'medium',
          tags: { component: 'rate_limit', type: 'login' },
          extra: { ip: ctx.ip, userAgent: ctx.userAgent },
        }
      );
    },
  },

  // Password reset attempts
  password_reset: {
    name: 'password_reset',
    maxRequests: 3,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `pwd_reset:${ctx.ip || 'unknown'}`,
  },

  // API calls per user
  api_per_user: {
    name: 'api_per_user',
    maxRequests: 1000,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `api_user:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // API calls per tenant (for multi-tenant isolation)
  api_per_tenant: {
    name: 'api_per_tenant',
    maxRequests: 10000,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `api_tenant:${ctx.tenantId || 'unknown'}`,
  },

  // File upload attempts
  file_upload: {
    name: 'file_upload',
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `upload:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Payment attempts
  payment: {
    name: 'payment',
    maxRequests: 5,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `payment:${ctx.userId || ctx.ip || 'unknown'}`,
    onLimitReached: (ctx) => {
      prodConsole.warn('Payment rate limit exceeded', { userId: ctx.userId, ip: ctx.ip });
      errorReporter.reportError(
        new Error('Suspicious payment activity detected'),
        {
          severity: 'high',
          tags: { component: 'rate_limit', type: 'payment' },
          extra: { userId: ctx.userId, ip: ctx.ip },
        }
      );
    },
  },

  // SMS sending
  sms_sending: {
    name: 'sms_sending',
    maxRequests: 100,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `sms:${ctx.tenantId || 'unknown'}`,
  },

  // Email sending
  email_sending: {
    name: 'email_sending',
    maxRequests: 500,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `email:${ctx.tenantId || 'unknown'}`,
  },

  // Data export/download
  data_export: {
    name: 'data_export',
    maxRequests: 5,
    windowMs: 60 * 60 * 1000, // 1 hour
    keyGenerator: (ctx) => `export:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Bulk operations
  bulk_operation: {
    name: 'bulk_operation',
    maxRequests: 3,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `bulk:${ctx.userId || ctx.ip || 'unknown'}`,
  },

  // Search queries
  search: {
    name: 'search',
    maxRequests: 100,
    windowMs: 60 * 1000, // 1 minute
    keyGenerator: (ctx) => `search:${ctx.userId || ctx.ip || 'unknown'}`,
  },
};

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

// Utility functions for common use cases
export async function checkLoginRateLimit(ip: string, userAgent?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('login', { ip, userAgent });
}

export async function checkAPIRateLimit(userId: string, tenantId?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('api_per_user', { userId, tenantId });
}

export async function checkPaymentRateLimit(userId: string, ip?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('payment', { userId, ip });
}

export async function checkFileUploadRateLimit(userId: string, ip?: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('file_upload', { userId, ip });
}

export async function checkSMSRateLimit(tenantId: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('sms_sending', { tenantId });
}

export async function checkEmailRateLimit(tenantId: string): Promise<RateLimitResult> {
  return rateLimitGuard.checkRateLimit('email_sending', { tenantId });
}

// Rate limit error class
export class RateLimitExceededError extends Error {
  constructor(
    public rule: string,
    public retryAfter: number,
    public remaining: number
  ) {
    super(`Rate limit exceeded for ${rule}. Try again in ${retryAfter} seconds.`);
    this.name = 'RateLimitExceededError';
  }
}
