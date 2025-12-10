/**
 * Predictive Analytics Hooks
 *
 * Provides risk scoring, alerts, grade trends, and attendance pattern analysis.
 * Part of Phase 3.1 Predictive Analytics.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export type RiskLevel = "low" | "moderate" | "high" | "critical";
export type AlertSeverity = "info" | "warning" | "critical";
export type AlertStatus = "active" | "acknowledged" | "resolved" | "dismissed";
export type AlertType =
  | "attendance_pattern"
  | "grade_drop"
  | "missing_assignments"
  | "chronic_absenteeism"
  | "overall_risk_increase";

export interface StudentRiskScore {
  id: string;
  tenant_id: string;
  student_id: string;
  academic_year_id?: string;
  term_id?: string;
  attendance_risk: number;
  grade_risk: number;
  assignment_risk: number;
  behavior_risk: number;
  overall_risk_score: number;
  risk_level: RiskLevel;
  metrics: {
    attendance_rate?: number;
    consecutive_absences?: number;
    grade_avg?: number;
    grade_trend?: number;
    missing_assignments?: number;
    total_assignments?: number;
  };
  calculated_at: string;
  created_at: string;
  updated_at: string;
  // Joined data
  student?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
    class?: { name: string };
  };
}

export interface RiskAlert {
  id: string;
  tenant_id: string;
  student_id: string;
  risk_score_id?: string;
  alert_type: AlertType;
  severity: AlertSeverity;
  title: string;
  description?: string;
  metrics: Record<string, unknown>;
  status: AlertStatus;
  acknowledged_by?: string;
  acknowledged_at?: string;
  resolved_by?: string;
  resolved_at?: string;
  resolution_notes?: string;
  created_at: string;
  // Joined data
  student?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
    class?: { name: string };
  };
}

export interface GradeTrend {
  id: string;
  tenant_id: string;
  student_id: string;
  subject_id?: string;
  term_id?: string;
  assessment_date: string;
  assessment_type?: string;
  score: number;
  max_score: number;
  percentage: number;
  running_average?: number;
  trend_direction?: "up" | "down" | "stable";
  trend_percentage?: number;
  created_at: string;
  // Joined data
  subject?: { name: string };
}

export interface AttendancePattern {
  id: string;
  tenant_id: string;
  student_id: string;
  pattern_type: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  occurrence_count: number;
  metrics: Record<string, unknown>;
  is_active: boolean;
  parent_notified: boolean;
  parent_notified_at?: string;
  detected_at: string;
  created_at: string;
}

export interface RiskDashboardStats {
  totalStudents: number;
  criticalRisk: number;
  highRisk: number;
  moderateRisk: number;
  lowRisk: number;
  activeAlerts: number;
  unacknowledgedAlerts: number;
}

// ============================================
// Risk Score Hooks
// ============================================

/**
 * Fetch all student risk scores with filters
 */
export function useStudentRiskScores(filters?: {
  riskLevel?: RiskLevel | RiskLevel[];
  classId?: string;
  termId?: string;
  minScore?: number;
}) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-risk-scores", profile?.tenant_id, filters],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      let query = supabase
        .from("student_risk_scores")
        .select(
          `
          *,
          student:students(
            id, first_name, last_name, admission_number,
            class:classes(name)
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("overall_risk_score", { ascending: false });

      if (filters?.riskLevel) {
        const levels = Array.isArray(filters.riskLevel)
          ? filters.riskLevel
          : [filters.riskLevel];
        query = query.in("risk_level", levels);
      }
      if (filters?.termId) {
        query = query.eq("term_id", filters.termId);
      }
      if (filters?.minScore !== undefined) {
        query = query.gte("overall_risk_score", filters.minScore);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Filter by class if specified (need to do this client-side due to nested join)
      if (filters?.classId && data) {
        return data.filter(
          (d: StudentRiskScore & { student?: { class?: { id: string } } }) =>
            d.student?.class?.id === filters.classId
        ) as StudentRiskScore[];
      }

      return data as StudentRiskScore[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get risk score for a specific student
 */
export function useStudentRiskScore(studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-risk-score", studentId],
    queryFn: async () => {
      if (!studentId) throw new Error("Student ID required");

      const { data, error } = await supabase
        .from("student_risk_scores")
        .select("*")
        .eq("student_id", studentId)
        .order("calculated_at", { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data as StudentRiskScore | null;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Calculate/recalculate risk score for a student
 */
export function useCalculateRiskScore() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentId,
      termId,
    }: {
      studentId: string;
      termId?: string;
    }) => {
      const { data, error } = await supabase.rpc(
        "calculate_student_risk_score",
        {
          p_student_id: studentId,
          p_term_id: termId || null,
        }
      );

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-risk-scores"] });
      queryClient.invalidateQueries({ queryKey: ["student-risk-score"] });
      queryClient.invalidateQueries({ queryKey: ["risk-alerts"] });
      toast.success("Risk score calculated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to calculate risk: ${error.message}`);
    },
  });
}

/**
 * Bulk calculate risk scores for all students
 */
export function useBulkCalculateRiskScores() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (termId?: string) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Get all active students
      const { data: students, error: studentsError } = await supabase
        .from("students")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "enrolled");

      if (studentsError) throw studentsError;

      // Calculate risk for each student
      let successCount = 0;
      let errorCount = 0;

      for (const student of students || []) {
        try {
          await supabase.rpc("calculate_student_risk_score", {
            p_student_id: student.id,
            p_term_id: termId || null,
          });
          successCount++;
        } catch {
          errorCount++;
        }
      }

      return { successCount, errorCount, total: students?.length || 0 };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["student-risk-scores"] });
      queryClient.invalidateQueries({ queryKey: ["risk-alerts"] });
      toast.success(
        `Calculated ${data.successCount}/${data.total} risk scores`
      );
    },
    onError: (error: Error) => {
      toast.error(`Failed to calculate risks: ${error.message}`);
    },
  });
}

// ============================================
// Risk Alert Hooks
// ============================================

/**
 * Fetch risk alerts with filters
 */
export function useRiskAlerts(filters?: {
  status?: AlertStatus | AlertStatus[];
  severity?: AlertSeverity | AlertSeverity[];
  alertType?: AlertType;
  studentId?: string;
  limit?: number;
}) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["risk-alerts", profile?.tenant_id, filters],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      let query = supabase
        .from("risk_alerts")
        .select(
          `
          *,
          student:students(
            id, first_name, last_name, admission_number,
            class:classes(name)
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (filters?.status) {
        const statuses = Array.isArray(filters.status)
          ? filters.status
          : [filters.status];
        query = query.in("status", statuses);
      }
      if (filters?.severity) {
        const severities = Array.isArray(filters.severity)
          ? filters.severity
          : [filters.severity];
        query = query.in("severity", severities);
      }
      if (filters?.alertType) {
        query = query.eq("alert_type", filters.alertType);
      }
      if (filters?.studentId) {
        query = query.eq("student_id", filters.studentId);
      }
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as RiskAlert[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Acknowledge a risk alert
 */
export function useAcknowledgeAlert() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("risk_alerts")
        .update({
          status: "acknowledged",
          acknowledged_by: profile?.id,
          acknowledged_at: new Date().toISOString(),
        })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["risk-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["risk-dashboard-stats"] });
      toast.success("Alert acknowledged");
    },
    onError: (error: Error) => {
      toast.error(`Failed to acknowledge: ${error.message}`);
    },
  });
}

/**
 * Resolve a risk alert
 */
export function useResolveAlert() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      alertId,
      notes,
    }: {
      alertId: string;
      notes?: string;
    }) => {
      const { error } = await supabase
        .from("risk_alerts")
        .update({
          status: "resolved",
          resolved_by: profile?.id,
          resolved_at: new Date().toISOString(),
          resolution_notes: notes,
        })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["risk-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["risk-dashboard-stats"] });
      toast.success("Alert resolved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to resolve: ${error.message}`);
    },
  });
}

/**
 * Dismiss a risk alert
 */
export function useDismissAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("risk_alerts")
        .update({ status: "dismissed" })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["risk-alerts"] });
      toast.success("Alert dismissed");
    },
    onError: (error: Error) => {
      toast.error(`Failed to dismiss: ${error.message}`);
    },
  });
}

// ============================================
// Grade Trend Hooks
// ============================================

/**
 * Fetch grade trends for a student
 */
export function useStudentGradeTrends(studentId?: string, subjectId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["grade-trends", studentId, subjectId],
    queryFn: async () => {
      if (!studentId) throw new Error("Student ID required");

      let query = supabase
        .from("grade_trends")
        .select(
          `
          *,
          subject:subjects(name)
        `
        )
        .eq("student_id", studentId)
        .order("assessment_date", { ascending: true });

      if (subjectId) {
        query = query.eq("subject_id", subjectId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as GradeTrend[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// ============================================
// Attendance Pattern Hooks
// ============================================

/**
 * Fetch attendance patterns for a student
 */
export function useAttendancePatterns(studentId?: string, activeOnly = true) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance-patterns", studentId, activeOnly],
    queryFn: async () => {
      if (!studentId) throw new Error("Student ID required");

      let query = supabase
        .from("attendance_patterns")
        .select("*")
        .eq("student_id", studentId)
        .order("detected_at", { ascending: false });

      if (activeOnly) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AttendancePattern[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Detect attendance patterns for a student
 */
export function useDetectAttendancePatterns() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.rpc("detect_attendance_patterns", {
        p_student_id: studentId,
      });

      if (error) throw error;
      return data as number;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["attendance-patterns"] });
      if (count > 0) {
        toast.info(`Detected ${count} attendance pattern(s)`);
      }
    },
    onError: (error: Error) => {
      toast.error(`Failed to detect patterns: ${error.message}`);
    },
  });
}

// ============================================
// Dashboard Statistics
// ============================================

/**
 * Get risk dashboard statistics
 */
export function useRiskDashboardStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["risk-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Get risk score distribution
      const { data: riskScores, error: riskError } = await supabase
        .from("student_risk_scores")
        .select("risk_level")
        .eq("tenant_id", profile.tenant_id);

      if (riskError) throw riskError;

      // Get student count
      const { count: totalStudents, error: studentError } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "enrolled");

      if (studentError) throw studentError;

      // Get active alerts
      const { data: alerts, error: alertError } = await supabase
        .from("risk_alerts")
        .select("status")
        .eq("tenant_id", profile.tenant_id)
        .in("status", ["active", "acknowledged"]);

      if (alertError) throw alertError;

      const stats: RiskDashboardStats = {
        totalStudents: totalStudents || 0,
        criticalRisk:
          riskScores?.filter((r) => r.risk_level === "critical").length || 0,
        highRisk:
          riskScores?.filter((r) => r.risk_level === "high").length || 0,
        moderateRisk:
          riskScores?.filter((r) => r.risk_level === "moderate").length || 0,
        lowRisk: riskScores?.filter((r) => r.risk_level === "low").length || 0,
        activeAlerts: alerts?.length || 0,
        unacknowledgedAlerts:
          alerts?.filter((a) => a.status === "active").length || 0,
      };

      return stats;
    },
    enabled: !!profile?.tenant_id,
  });
}
