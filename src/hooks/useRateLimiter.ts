/**
 * React hook for rate limiting
 */

import { useState, useCallback, useEffect } from 'react';
import { rateLimiter } from '@/lib/rate-limiter-client';
import { toast } from 'sonner';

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
    rateLimiter.getRemaining(key, maxRequests).then(setRemaining);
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
