/**
 * Idle Timeout Hook
 * Automatically logs out users after a period of inactivity
 */

import { useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { prodConsole } from '@/lib/production-logger';
import { toast } from 'sonner';

interface UseIdleTimeoutOptions {
  /**
   * Idle timeout in milliseconds
   * @default 3600000 (1 hour)
   */
  timeout?: number;

  /**
   * Warning time before logout in milliseconds
   * @default 300000 (5 minutes)
   */
  warningTime?: number;

  /**
   * Whether idle timeout is enabled
   * @default true
   */
  enabled?: boolean;

  /**
   * Callback when user becomes idle
   */
  onIdle?: () => void;

  /**
   * Callback when warning is shown
   */
  onWarning?: () => void;
}

const DEFAULT_TIMEOUT = 60 * 60 * 1000; // 1 hour
const DEFAULT_WARNING_TIME = 5 * 60 * 1000; // 5 minutes

/**
 * Events that indicate user activity
 */
const ACTIVITY_EVENTS = [
  'mousedown',
  'mousemove',
  'keypress',
  'scroll',
  'touchstart',
  'click',
  'focus',
] as const;

export function useIdleTimeout(options: UseIdleTimeoutOptions = {}) {
  const {
    timeout = DEFAULT_TIMEOUT,
    warningTime = DEFAULT_WARNING_TIME,
    enabled = true,
    onIdle,
    onWarning,
  } = options;

  const { signOut, user } = useAuth();

  const lastActivityTime = useRef<number>(Date.now());
  const warningShown = useRef<boolean>(false);
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetTimer = useCallback(() => {
    lastActivityTime.current = Date.now();
    warningShown.current = false;

    // Clear existing timers
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
    }

    if (!enabled || !user) {
      return;
    }

    // Set warning timer
    const warningTimeout = timeout - warningTime;
    if (warningTimeout > 0) {
      warningTimerRef.current = setTimeout(() => {
        if (!warningShown.current) {
          warningShown.current = true;

          prodConsole.log('User idle warning triggered');

          toast.warning('Session Expiring Soon', {
            description: `You will be logged out in ${Math.round(warningTime / 60000)} minutes due to inactivity.`,
            duration: warningTime,
          });

          onWarning?.();
        }
      }, warningTimeout);
    }

    // Set idle timeout timer
    idleTimerRef.current = setTimeout(() => {
      prodConsole.log('User idle timeout triggered - logging out');

      toast.info('Session Expired', {
        description: 'You have been logged out due to inactivity.',
      });

      onIdle?.();
      Promise.resolve(signOut({ forced: true })).catch((error: unknown) => {
        prodConsole.error('Idle sign-out failed:', error);
      });
    }, timeout);
  }, [enabled, timeout, warningTime, user, signOut, onIdle, onWarning]);

  const handleActivity = useCallback(() => {
    const now = Date.now();
    const timeSinceLastActivity = now - lastActivityTime.current;

    // Throttle activity tracking to once per second to avoid excessive resets
    if (timeSinceLastActivity > 1000) {
      resetTimer();
    }
  }, [resetTimer]);

  useEffect(() => {
    if (!enabled || !user) {
      return;
    }

    // Initialize timer
    resetTimer();

    // Add event listeners for user activity
    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Add visibility change listener
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Check if session is still valid when tab becomes visible
        const timeSinceLastActivity = Date.now() - lastActivityTime.current;
        if (timeSinceLastActivity > timeout) {
          prodConsole.log('Session expired while tab was hidden');
          Promise.resolve(signOut({ forced: true })).catch((error: unknown) => {
            prodConsole.error('Sign-out after hidden-tab expiry failed:', error);
          });
        } else {
          resetTimer();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Cleanup
    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
      if (warningTimerRef.current) {
        clearTimeout(warningTimerRef.current);
      }

      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });

      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, user, timeout, handleActivity, resetTimer, signOut]);

  return {
    resetTimer,
    lastActivityTime: lastActivityTime.current,
  };
}
