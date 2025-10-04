/**
 * React hook for rate limiting
 */

import { useState, useCallback } from 'react';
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
  const [remaining, setRemaining] = useState(() => rateLimiter.getRemaining(key, maxRequests));

  const checkLimit = useCallback((): boolean => {
    const allowed = rateLimiter.isAllowed(key, maxRequests, windowMs);
    
    if (!allowed) {
      const resetTime = rateLimiter.getResetTime(key);
      const resetSeconds = Math.ceil(resetTime / 1000);
      
      toast.error(`Rate limit exceeded. Try again in ${resetSeconds} seconds.`);
      
      if (onLimit) {
        onLimit();
      }
    }

    setRemaining(rateLimiter.getRemaining(key, maxRequests));
    return allowed;
  }, [key, maxRequests, windowMs, onLimit]);

  const reset = useCallback(() => {
    rateLimiter.reset(key);
    setRemaining(rateLimiter.getRemaining(key, maxRequests));
  }, [key, maxRequests]);

  return {
    checkLimit,
    remaining,
    reset,
  };
}
