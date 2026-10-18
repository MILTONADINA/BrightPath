/**
 * Hook for quota warning system
 * Provides warning state at 80% and 95% thresholds with visual indicators
 */

import { useMemo } from 'react';
import { useQuota } from './useQuota';
import type { QuotaStatus } from '@/lib/entitlements/quotaService';

export interface QuotaWarningState {
  status: QuotaStatus | null;
  currentUsage: number | null;
  limit: number | undefined;
  percentUsed: number | null;
  isAtLimit: boolean;
  isAtWarning95: boolean;
  isAtWarning80: boolean;
  shouldShowWarning: boolean;
  warningLevel: 'none' | 'info' | 'warning' | 'error';
  remaining: number | null;
  resetDate?: string;
  availability: 'idle' | 'pending' | 'ready' | 'stale' | 'error';
  error: unknown;
  retry: () => Promise<void>;
}

export function useQuotaWarning(counterKey: string, _label?: string): QuotaWarningState {
  const quota = useQuota(counterKey);
  const { status, currentUsage, availability, error, refetch } = quota;

  const warningState = useMemo(() => {
    if (availability === 'error') {
      return {
        status: null,
        currentUsage: null,
        limit: undefined,
        percentUsed: null,
        isAtLimit: false,
        isAtWarning95: false,
        isAtWarning80: false,
        shouldShowWarning: true,
        warningLevel: 'error' as const,
        remaining: null,
        availability,
        error,
        retry: refetch,
      };
    }

    if (!status || status.unlimited) {
      return {
        status,
        currentUsage,
        limit: undefined,
        percentUsed: 0,
        isAtLimit: false,
        isAtWarning95: false,
        isAtWarning80: false,
        shouldShowWarning: false,
        warningLevel: 'none' as const,
        remaining: null,
        availability,
        error,
        retry: refetch,
      };
    }

    const limit = status.limit || 0;
    const usage = status.current || currentUsage || 0;
    const percentUsed = limit > 0 ? (usage / limit) * 100 : 0;
    const remaining = Math.max(0, limit - usage);

    const isAtLimit = !status.allowed || usage >= limit;
    const isAtWarning95 = percentUsed >= 95 && !isAtLimit;
    const isAtWarning80 = percentUsed >= 80 && !isAtLimit && !isAtWarning95;

    let warningLevel: 'none' | 'info' | 'warning' | 'error' = 'none';
    if (isAtLimit) {
      warningLevel = 'error';
    } else if (isAtWarning95) {
      warningLevel = 'warning';
    } else if (isAtWarning80) {
      warningLevel = 'info';
    }

    const shouldShowWarning = isAtLimit || isAtWarning95 || isAtWarning80;

    return {
      status,
      currentUsage: usage,
      limit,
      percentUsed,
      isAtLimit,
      isAtWarning95,
      isAtWarning80,
      shouldShowWarning,
      warningLevel,
      remaining,
      resetDate: status.period_end,
      availability,
      error,
      retry: refetch,
    };
  }, [availability, currentUsage, error, refetch, status]);

  return warningState;
}
