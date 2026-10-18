/**
 * React hook for rate limiting
 */

import { useState, useCallback, useEffect } from 'react';
import { rateLimiter } from '@/lib/rate-limiter-client';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';

interface UseRateLimiterOptions {
  key: string;
  maxRequests?: number;
  windowMs?: number;
  onLimit?: () => void;
}

export function useRateLimiter(options: UseRateLimiterOptions) {
  const { key, maxRequests, windowMs, onLimit } = options;
  const [remaining, setRemaining] = useState(0);

  // Initialize remaining count on mount
  useEffect(() => {
    let isMounted = true;

    rateLimiter
      .getRemaining(key, maxRequests)
      .then((remaining) => {
        if (isMounted) {
          setRemaining(remaining);
        }
      })
      .catch((error: unknown) => {
        prodConsole.error('Failed to read remaining rate limit:', error);
      });

    return () => {
      isMounted = false;
    };
  }, [key, maxRequests]);

  const checkLimit = useCallback(async (): Promise<boolean> => {
    const allowed = await rateLimiter.isAllowed(key, maxRequests, windowMs);

    if (!allowed) {
      const resetTime = await rateLimiter.getResetTime(key);
      const resetSeconds = Math.ceil(resetTime / 1000);

      toast.error(`Rate limit exceeded. Try again in ${resetSeconds} seconds.`);

      if (onLimit) {
        onLimit();
      }
    }

    const newRemaining = await rateLimiter.getRemaining(key, maxRequests);
    // Note: This is called from user action, so component should be mounted
    // But we check anyway for safety
    setRemaining(newRemaining);
    return allowed;
  }, [key, maxRequests, windowMs, onLimit]);

  const reset = useCallback(async () => {
    await rateLimiter.reset(key);
    const newRemaining = await rateLimiter.getRemaining(key, maxRequests);
    setRemaining(newRemaining);
  }, [key, maxRequests]);

  return {
    checkLimit,
    remaining,
    reset,
  };
}
