/**
 * Meals & Naps Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchEcdChildren,
  fetchFeedingLogs,
  fetchNapLogs,
  logMeal,
  logNap,
  type ChildInfo,
  type FeedingLog,
  type NapLog,
  type MealFormData,
  type NapFormData,
} from "@/lib/api/preprimary";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday, tenantWallClockTime } from '@/lib/date/tenant-day';

export type { ChildInfo, FeedingLog, NapLog, MealFormData, NapFormData };

/**
 * Compute nap duration in minutes from two HH:mm (or HH:mm:ss) time strings.
 * Returns undefined when either bound is missing/unparseable. Handles naps
 * that cross midnight by adding a full day.
 */
export function napDurationMinutes(
  start?: string,
  end?: string
): number | undefined {
  if (!start || !end) return undefined;
  const toMinutes = (t: string): number | undefined => {
    const [h, m] = t.split(":");
    const hours = Number(h);
    const mins = Number(m);
    if (!Number.isFinite(hours) || !Number.isFinite(mins)) return undefined;
    return hours * 60 + mins;
  };
  const startMin = toMinutes(start);
  const endMin = toMinutes(end);
  if (startMin === undefined || endMin === undefined) return undefined;
  const diff = endMin - startMin;
  return diff >= 0 ? diff : diff + 24 * 60;
}

/**
 * Hook to fetch ECD children
 */
export function useEcdChildren() {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  return useQuery({
    queryKey: ["ecd-children", tenantId],
    queryFn: () => fetchEcdChildren(tenantId!),
    enabled: !!tenantId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook to fetch feeding logs
 */
export function useFeedingLogs(studentId?: string, date?: string) {
  return useQuery({
    queryKey: ["feeding-logs", studentId, date],
    queryFn: () => fetchFeedingLogs(studentId!, date!),
    enabled: !!studentId && !!date,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to fetch nap logs
 */
export function useNapLogs(studentId?: string, date?: string) {
  return useQuery({
    queryKey: ["nap-logs", studentId, date],
    queryFn: () => fetchNapLogs(studentId!, date!),
    enabled: !!studentId && !!date,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to log meal
 */
export function useLogMeal(studentId: string, resetForm: () => void) {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { user, getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const queryClient = useQueryClient();
  const { locale, isLoading: configLoading } = useTenantConfig();
  // INV-TIME-001: feeding_logs.log_date is @db.Date. Browser-local `format`
  // selected a different row from the tenant day for remote/travelling staff.
  return useMutation({
    mutationFn: async (data: MealFormData) => {
      if (!user?.id || !tenantId) throw new Error("Not authenticated");
      if (configLoading) throw new Error("School timezone is still loading");
      const instant = new Date();
      const today = tenantToday(locale.timezone, instant);
      const mealTime = tenantWallClockTime(locale.timezone, instant);
      await requirePermission(user.id, "create", "feeding_log");
      const result = await logMeal(tenantId, studentId, today, mealTime, data, user.id);
      await logAuditEvent({
        userId: user.id,
        tenantId,
        action: "meal.logged",
        entityType: "feeding_log",
        entityId: studentId, // Using studentId as proxy if result doesn't have ID immediately or for context
        details: { mealType: data.meal_type, ateAmount: data.ate_amount },
      });
      return result;
    },
    onSuccess: () => {
      toast.success("Meal logged successfully!");
      queryClient.invalidateQueries({ queryKey: ["feeding-logs"] });
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to log meal: ${error.message}`);
    },
  });
}

/**
 * Hook to log nap
 */
export function useLogNap(studentId: string, resetForm: () => void) {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { user, getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const queryClient = useQueryClient();
  const { locale, isLoading: configLoading } = useTenantConfig();
  // INV-TIME-001: nap_logs.log_date is the same tenant calendar-day contract.
  const today = configLoading ? '' : tenantToday(locale.timezone);

  return useMutation({
    mutationFn: async (data: NapFormData) => {
      if (!user?.id || !tenantId) throw new Error("Not authenticated");
      if (configLoading) throw new Error("School timezone is still loading");
      await requirePermission(user.id, "create", "nap_log");
      const result = await logNap(tenantId, studentId, today, data, user.id);
      await logAuditEvent({
        userId: user.id,
        tenantId,
        action: "nap.logged",
        entityType: "nap_log",
        entityId: studentId,
        details: {
          napStart: data.nap_start,
          napEnd: data.nap_end,
          duration: napDurationMinutes(data.nap_start, data.nap_end),
        },
      });
      return result;
    },
    onSuccess: () => {
      toast.success("Nap logged successfully!");
      queryClient.invalidateQueries({ queryKey: ["nap-logs"] });
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to log nap: ${error.message}`);
    },
  });
}
