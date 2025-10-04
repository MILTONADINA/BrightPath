/**
 * React hook for rate limiting
 */

import { useCallback, useRef } from 'react';
import { useToast } from './use-toast';

interface RateLimiterOptions {
  key: string;
  maxRequests: number;
  windowMs: number;
}

interface RateLimitState {
  requests: number[];
  windowStart: number;
}

export function useRateLimiter({ key, maxRequests, windowMs }: RateLimiterOptions) {
  const { toast } = useToast();
  const stateRef = useRef<Map<string, RateLimitState>>(new Map());

  const checkLimit = useCallback((): boolean => {
    const now = Date.now();
    const state = stateRef.current.get(key) || { requests: [], windowStart: now };

    // Remove requests outside the current window
    const validRequests = state.requests.filter(
      timestamp => now - timestamp < windowMs
    );

    if (validRequests.length >= maxRequests) {
      const oldestRequest = Math.min(...validRequests);
      const resetTime = new Date(oldestRequest + windowMs);
      
      toast({
        title: 'Too many requests',
        description: `Please wait until ${resetTime.toLocaleTimeString()} before trying again.`,
        variant: 'destructive',
      });
      
      return false;
    }

    // Add current request
    validRequests.push(now);
    stateRef.current.set(key, { requests: validRequests, windowStart: state.windowStart });

    return true;
  }, [key, maxRequests, windowMs, toast]);

  const reset = useCallback(() => {
    stateRef.current.delete(key);
  }, [key]);

  return { checkLimit, reset };
}
