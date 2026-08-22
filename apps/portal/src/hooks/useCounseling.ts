import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as counselingApi from "@/lib/api/counseling";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { SchoolCounselingSession as CounselingSession, WelfareRecord } from "@/lib/api/counseling";

interface ApiError { message?: string; }

export function useCounselingSessions() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["counseling_sessions", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return counselingApi.fetchSchoolCounselingSessions(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });
}

export function useWelfareRecords() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["welfare_records", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return counselingApi.fetchWelfareRecords(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (session: {
      student_id: string;
      date?: string;
      session_date?: string;
      session_time?: string;
      type: 'academic' | 'behavioral' | 'career' | 'personal' | 'other';
      notes?: string;
      counselor_id?: string | null;
    }) => {
      if (!profile?.id || !profile?.school_id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "counseling_sessions");

      const result = await counselingApi.createSchoolCounselingSession(session, profile.school_id, profile.id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "counseling_session.created",
        entityType: "counseling_session",
        entityId: result?.id,
        details: { studentId: session.student_id, type: session.type },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counseling_sessions"] });
      toast.success("Session scheduled successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to schedule session: ${err.message}`);
    },
  });
}

export function useUpdateSessionStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'completed' | 'cancelled' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "counseling_sessions", id);

      const result = await counselingApi.updateSessionStatus(id, status);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "counseling_session.status_updated",
        entityType: "counseling_session",
        entityId: id,
        details: { status },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counseling_sessions"] });
      toast.success("Session status updated");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update session: ${err.message}`);
    },
  });
}

export function useCreateWelfareRecord() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (record: {
      student_id: string;
      category: 'mental_health' | 'family' | 'financial' | 'social' | 'health' | 'other';
      severity: 'low' | 'medium' | 'high' | 'critical';
      description: string;
      reported_by?: string;
    }) => {
      if (!profile?.id || !profile?.school_id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "welfare_records");

      const result = await counselingApi.createWelfareRecord(record, profile.school_id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "welfare_record.created",
        entityType: "welfare_record",
        entityId: result?.id,
        details: { studentId: record.student_id, severity: record.severity },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["welfare_records"] });
      toast.success("Welfare concern reported");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to report concern: ${err.message}`);
    },
  });
}

export function useUpdateWelfareStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'open' | 'monitoring' | 'resolved' | 'referred' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "welfare_records", id);

      const result = await counselingApi.updateWelfareStatus(id, status, profile?.id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "welfare_record.status_updated",
        entityType: "welfare_record",
        entityId: id,
        details: { status },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["welfare_records"] });
      toast.success("Status updated");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update status: ${err.message}`);
    },
  });
}
