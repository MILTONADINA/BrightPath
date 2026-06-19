/**
 * Extra-Curricular - sessions
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { ActivitySession } from './types';

export function useActivitySessions(filters?: { activityId?: string; fromDate?: string; toDate?: string; upcoming?: boolean }) {
  return useQuery({
    queryKey: ["activity-sessions", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.activityId) params.append("activityId", filters.activityId);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      if (filters?.upcoming) params.append("upcoming", "true");
      const { data } = await backendApi.get(`/activities/sessions/list?${params}`);
      // backendApi unwraps the {success,data} envelope; tolerate bare array
      // or paginated {data,meta} so the query never returns undefined.
      return (Array.isArray(data) ? data : (data?.data ?? [])) as ActivitySession[];
    },
  });
}

export function useCreateActivitySession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ activityId, ...session }: Partial<ActivitySession> & { activityId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activity_sessions");
      const { data } = await backendApi.post(`/activities/${activityId}/sessions`, session);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_created", entityType: "activity_session", entityId: (data?.data ?? data)?.id,
        details: { activityId, date: session.session_date },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Session scheduled successfully" });
    },
    onError: () => { toast({ title: "Failed to schedule session", variant: "destructive" }); },
  });
}

export function useCancelSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_sessions", id);
      const { data } = await backendApi.post(`/activities/sessions/${id}/cancel`, { reason });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_cancelled", entityType: "activity_session", entityId: id,
        details: { reason },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Session cancelled" });
    },
    onError: () => { toast({ title: "Failed to cancel session", variant: "destructive" }); },
  });
}

export function useRecordSessionAttendance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, attendees }: { id: string; attendees: { studentId: string; present: boolean }[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_sessions", id);
      const { data } = await backendApi.post(`/activities/sessions/${id}/attendance`, { attendees });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.attendance_recorded", entityType: "activity_session", entityId: id,
        details: { attendeeCount: attendees.length },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Attendance recorded" });
    },
    onError: () => { toast({ title: "Failed to record attendance", variant: "destructive" }); },
  });
}
