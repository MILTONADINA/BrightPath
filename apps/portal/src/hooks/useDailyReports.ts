/**
 * Daily Reports Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { useStableTenantDay } from '@/hooks/useStableTenantDay';
import {
  fetchEcdChildren,
  fetchTodaysReports,
  fetchChildReport,
  saveDailyActivityReport,
  sendDailyReportToParent,
  type ChildInfo,
  type DailyActivityReport,
  type DailyReportFormData,
} from "@/lib/api/preprimary";

export type { ChildInfo, DailyActivityReport, DailyReportFormData };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * INV-TIME-001: daily_activity_reports.report_date is @db.Date. The old hooks
 * derived it from the browser's day, so remote staff could read/write/send a
 * different report row than the tenant-local backend regarded as "today".
 */
export function useDailyReportDay() {
  const { locale, isLoading } = useTenantConfig();
  const today = useStableTenantDay(locale.timezone, null, !isLoading);
  return { today: today ?? '', isReady: Boolean(today) };
}

/**
 * Hook to fetch ECD children for reports
 */
export function useEcdChildrenForReports() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["ecd-children", profile?.tenant_id],
    queryFn: () => fetchEcdChildren(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch today's reports
 */
export function useTodaysReports(reportDay: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["daily-reports", profile?.tenant_id, reportDay],
    queryFn: () => fetchTodaysReports(profile!.tenant_id!, reportDay),
    enabled: !!profile?.tenant_id && Boolean(reportDay),
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to fetch existing report for selected child
 */
export function useChildReport(studentId: string | undefined, reportDay: string) {
  return useQuery({
    queryKey: ["child-report", studentId, reportDay],
    queryFn: () => fetchChildReport(studentId!, reportDay),
    enabled: !!studentId && Boolean(reportDay),
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to save daily report
 */
export function useSaveDailyReport(studentId: string, reportDay: string) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: DailyReportFormData) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      if (!reportDay) throw new Error("School timezone is still loading");

      // Check permission for first item as proxy or general update
      await requirePermission(user.id, "create", "daily_report");

      const result = await saveDailyActivityReport(profile.tenant_id, studentId, reportDay, data, user.id);

      await logAuditEvent({
        userId: user.id,
        tenantId: profile.tenant_id,
        action: "daily_report.saved",
        entityType: "daily_report",
        entityId: studentId, // Using studentId as proxy
        details: { mood: data.mood },
      });

      return result;
    },
    onSuccess: async () => {
      toast.success("Report saved!");
      await queryClient.invalidateQueries({ queryKey: ["daily-reports"] });
      await queryClient.invalidateQueries({ queryKey: ["child-report"] });
    },
    onError: () => {
      toast.error("Failed to save report");
    },
  });
}

/**
 * Hook to send report to parent
 */
export function useSendReportToParent(studentId: string, reportDay: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!reportDay) throw new Error("School timezone is still loading");
      await logAuditEvent({
        userId: "system", // Or current user if available in context
        tenantId: "system",
        action: "daily_report.sent",
        entityType: "daily_report",
        entityId: studentId,
      });
      return sendDailyReportToParent(studentId, reportDay);
    },
    onSuccess: async () => {
      toast.success("Report sent to parent!");
      await queryClient.invalidateQueries({ queryKey: ["daily-reports"] });
      await queryClient.invalidateQueries({ queryKey: ["child-report"] });
    },
    onError: () => {
      toast.error("Failed to send report");
    },
  });
}
