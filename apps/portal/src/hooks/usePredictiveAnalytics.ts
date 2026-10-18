/**
 * Predictive Analytics Hooks - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { RiskLevel, AlertSeverity, AlertStatus, AlertType, StudentRiskScore, RiskAlert, GradeTrend, AttendancePattern, RiskDashboardStats, RiskScoreFilters, RiskAlertFilters } from "@/lib/api/analytics";

// Risk Score Hooks
export function useStudentRiskScores(filters?: analyticsApi.RiskScoreFilters, enabled = true) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["student-risk-scores", profile?.tenant_id, filters], queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); return analyticsApi.fetchStudentRiskScores(profile.tenant_id, filters); }, enabled: enabled && !!profile?.tenant_id });
}

export function useStudentRiskScore(studentId?: string) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["student-risk-score", studentId], queryFn: async () => { if (!studentId) throw new Error("Student ID required"); return analyticsApi.fetchStudentRiskScore(studentId); }, enabled: !!studentId && !!profile?.tenant_id });
}

export function useCalculateRiskScore() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentId, termId }: { studentId: string; termId?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "risk_scores");
      const result = await analyticsApi.calculateRiskScore(studentId, termId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "risk_score.calculated", entityType: "risk_score", details: { studentId, termId } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["student-risk-scores"] }); await queryClient.invalidateQueries({ queryKey: ["student-risk-score"] }); await queryClient.invalidateQueries({ queryKey: ["risk-alerts"] }); toast.success("Risk score calculated"); },
    onError: (error: Error) => { toast.error(`Failed to calculate risk: ${error.message}`); },
  });
}

export function useBulkCalculateRiskScores() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (termId?: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "risk_scores");
      const result = await analyticsApi.bulkCalculateRiskScores(profile.tenant_id, termId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "risk_scores.bulk_calculated", entityType: "risk_score", details: { termId, successCount: result.successCount, total: result.total } });
      return result;
    },
    onSuccess: async (data) => { await queryClient.invalidateQueries({ queryKey: ["student-risk-scores"] }); await queryClient.invalidateQueries({ queryKey: ["risk-alerts"] }); toast.success(`Calculated ${data.successCount}/${data.total} risk scores`); },
    onError: (error: Error) => { toast.error(`Failed to calculate risks: ${error.message}`); },
  });
}

// Risk Alert Hooks
export function useRiskAlerts(filters?: analyticsApi.RiskAlertFilters, enabled = true) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["risk-alerts", profile?.tenant_id, filters], queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); return analyticsApi.fetchRiskAlerts(profile.tenant_id, filters); }, enabled: enabled && !!profile?.tenant_id });
}

export function useAcknowledgeAlert() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "risk_alerts", alertId);
      const result = await analyticsApi.acknowledgeRiskAlert(alertId, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "risk_alert.acknowledged", entityType: "risk_alert", entityId: alertId, details: { acknowledged: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["risk-alerts"] }); await queryClient.invalidateQueries({ queryKey: ["risk-dashboard-stats"] }); toast.success("Alert acknowledged"); },
    onError: (error: Error) => { toast.error(`Failed to acknowledge: ${error.message}`); },
  });
}

export function useResolveAlert() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ alertId, notes }: { alertId: string; notes?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "risk_alerts", alertId);
      const result = await analyticsApi.resolveRiskAlert(alertId, profile.id, notes);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "risk_alert.resolved", entityType: "risk_alert", entityId: alertId, details: { resolved: true, hasNotes: !!notes } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["risk-alerts"] }); await queryClient.invalidateQueries({ queryKey: ["risk-dashboard-stats"] }); toast.success("Alert resolved"); },
    onError: (error: Error) => { toast.error(`Failed to resolve: ${error.message}`); },
  });
}

export function useDismissAlert() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (alertId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "risk_alerts", alertId);
      const result = await analyticsApi.dismissRiskAlert(alertId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "risk_alert.dismissed", entityType: "risk_alert", entityId: alertId, details: { dismissed: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["risk-alerts"] }); toast.success("Alert dismissed"); },
    onError: (error: Error) => { toast.error(`Failed to dismiss: ${error.message}`); },
  });
}

// Grade Trend Hooks
export function useStudentGradeTrends(studentId?: string, subjectId?: string) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["grade-trends", studentId, subjectId], queryFn: async () => { if (!studentId) throw new Error("Student ID required"); return analyticsApi.fetchStudentGradeTrends(studentId, subjectId); }, enabled: !!studentId && !!profile?.tenant_id });
}

// Attendance Pattern Hooks
export function useAttendancePatterns(studentId?: string, activeOnly = true) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["attendance-patterns", studentId, activeOnly], queryFn: async () => { if (!studentId) throw new Error("Student ID required"); return analyticsApi.fetchAttendancePatterns(studentId, activeOnly); }, enabled: !!studentId && !!profile?.tenant_id });
}

export function useDetectAttendancePatterns() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (studentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "attendance_patterns");
      const result = await analyticsApi.detectAttendancePatterns(studentId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "attendance_patterns.detected", entityType: "attendance_pattern", details: { studentId, count: result } });
      return result;
    },
    onSuccess: async (count) => { await queryClient.invalidateQueries({ queryKey: ["attendance-patterns"] }); if (count > 0) toast.info(`Detected ${count} attendance pattern(s)`); },
    onError: (error: Error) => { toast.error(`Failed to detect patterns: ${error.message}`); },
  });
}

// Dashboard Statistics
export function useRiskDashboardStats() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["risk-dashboard-stats", profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); return analyticsApi.fetchRiskDashboardStats(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}
