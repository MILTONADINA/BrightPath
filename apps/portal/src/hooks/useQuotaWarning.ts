/**
 * Hook for quota warning system
 * Provides warning state at 80% and 95% thresholds with visual indicators
 */

import { useMemo } from "react";
import { useQuota } from "./useQuota";
import type { QuotaStatus } from "@/lib/entitlements/quotaService";

export interface QuotaWarningState {
  status: QuotaStatus | null;
  currentUsage: number;
  limit: number | undefined;
  percentUsed: number;
  isAtLimit: boolean;
  isAtWarning95: boolean;
  isAtWarning80: boolean;
  shouldShowWarning: boolean;
  warningLevel: "none" | "info" | "warning" | "error";
  remaining: number;
  resetDate?: string;
}

export function useQuotaWarning(
  counterKey: string,
  _label?: string
): QuotaWarningState {
  const { status, currentUsage } = useQuota(counterKey);

  const warningState = useMemo(() => {
    if (!status || status.unlimited) {
      return {
        status,
        currentUsage: 0,
        limit: undefined,
        percentUsed: 0,
        isAtLimit: false,
        isAtWarning95: false,
        isAtWarning80: false,
        shouldShowWarning: false,
        warningLevel: "none" as const,
        remaining: Infinity,
      };
    }

    const limit = status.limit || 0;
    const usage = status.current || currentUsage || 0;
    const percentUsed = limit > 0 ? (usage / limit) * 100 : 0;
    const remaining = Math.max(0, limit - usage);

    const isAtLimit = !status.allowed || usage >= limit;
    const isAtWarning95 = percentUsed >= 95 && !isAtLimit;
    const isAtWarning80 = percentUsed >= 80 && !isAtLimit && !isAtWarning95;

    let warningLevel: "none" | "info" | "warning" | "error" = "none";
    if (isAtLimit) {
      warningLevel = "error";
    } else if (isAtWarning95) {
      warningLevel = "warning";
    } else if (isAtWarning80) {
      warningLevel = "info";
    }

    const shouldShowWarning = isAtLimit || isAtWarning95 || isAtWarning80;

    // Calculate reset date (end of current month)
    const now = new Date();
    const resetDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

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
      resetDate,
    };
  }, [status, currentUsage]);

  return warningState;
}

