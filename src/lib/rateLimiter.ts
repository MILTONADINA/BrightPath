/**
 * Client-side rate limiting utility
 * Prevents abuse of API endpoints and provides user feedback
 */

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  message?: string;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

class RateLimiter {
  private limits: Map<string, RateLimitEntry> = new Map();
  private configs: Map<string, RateLimitConfig> = new Map();

  /**
   * Configure rate limit for a specific key
   */
  configure(key: string, config: RateLimitConfig) {
    this.configs.set(key, config);
  }

  /**
   * Check if request is allowed
   * @returns true if allowed, false if rate limited
   */
  check(key: string): boolean {
    const config = this.configs.get(key);
    if (!config) {
      // Only warn in development - missing config is not critical
      if (import.meta.env.DEV) {
        // Use dynamic import to avoid blocking synchronous method
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.warn(`No rate limit config for key: ${key}`);
        }).catch(() => {
          // Fallback to console in dev if logger fails to load
          console.warn(`No rate limit config for key: ${key}`);
        });
      }
      return true;
    }

    const now = Date.now();
    const entry = this.limits.get(key);

    // No previous requests or window expired
    if (!entry || now > entry.resetTime) {
      this.limits.set(key, {
        count: 1,
        resetTime: now + config.windowMs,
      });
      return true;
    }

    // Within window
    if (entry.count < config.maxRequests) {
      entry.count++;
      return true;
    }

    // Rate limited
    return false;
  }

  /**
   * Get time until rate limit resets (in milliseconds)
   */
  getResetTime(key: string): number {
    const entry = this.limits.get(key);
    if (!entry) return 0;

    const now = Date.now();
    return Math.max(0, entry.resetTime - now);
  }

  /**
   * Get remaining requests in current window
   */
  getRemaining(key: string): number {
    const config = this.configs.get(key);
    const entry = this.limits.get(key);

    if (!config) return Infinity;
    if (!entry) return config.maxRequests;

    const now = Date.now();
    if (now > entry.resetTime) return config.maxRequests;

    return Math.max(0, config.maxRequests - entry.count);
  }

  /**
   * Reset rate limit for a key
   */
  reset(key: string) {
    this.limits.delete(key);
  }

  /**
   * Clear all rate limits
   */
  clearAll() {
    this.limits.clear();
  }
}

// Global rate limiter instance
export const rateLimiter = new RateLimiter();

// Configure common rate limits
rateLimiter.configure("auth:login", {
  maxRequests: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  message: "Too many login attempts. Please try again in 15 minutes.",
});

rateLimiter.configure("auth:signup", {
  maxRequests: 3,
  windowMs: 60 * 60 * 1000, // 1 hour
  message: "Too many signup attempts. Please try again later.",
});

rateLimiter.configure("auth:reset-password", {
  maxRequests: 3,
  windowMs: 60 * 60 * 1000, // 1 hour
  message: "Too many password reset requests. Please check your email or try again later.",
});

rateLimiter.configure("payment:initiate", {
  maxRequests: 5,
  windowMs: 10 * 60 * 1000, // 10 minutes
  message: "Too many payment requests. Please wait before trying again.",
});

rateLimiter.configure("communication:send", {
  maxRequests: 10,
  windowMs: 60 * 1000, // 1 minute
  message: "You're sending messages too quickly. Please slow down.",
});

rateLimiter.configure("api:general", {
  maxRequests: 100,
  windowMs: 60 * 1000, // 1 minute
  message: "Too many requests. Please slow down.",
});

/**
 * React hook for rate limiting
 */
export function useRateLimit(key: string) {
  const check = () => rateLimiter.check(key);
  const getRemaining = () => rateLimiter.getRemaining(key);
  const getResetTime = () => rateLimiter.getResetTime(key);
  const reset = () => rateLimiter.reset(key);

  return {
    check,
    getRemaining,
    getResetTime,
    reset,
  };
}

/**
 * Rate limit decorator for async functions
 */
export function rateLimit(key: string) {
  return function (
    target: unknown,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: unknown[]) {
      if (!rateLimiter.check(key)) {
        const config = rateLimiter['configs'].get(key);
        const resetTime = rateLimiter.getResetTime(key);
        const resetMinutes = Math.ceil(resetTime / 60000);

        throw new Error(
          config?.message ||
          `Rate limit exceeded. Try again in ${resetMinutes} minute(s).`
        );
      }

      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}
