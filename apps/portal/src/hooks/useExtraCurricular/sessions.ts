/**
 * Extra-Curricular - sessions
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { fetchAllRows } from "@/lib/api/pagination";
import { runKeyedActivityMutation } from "@/lib/api/activities/idempotency";
import { sortSessionsByDate } from "@/lib/api/activities/session-order";
import type { ActivitySession } from './types';

export function useActivitySessions(filters?: { activityId?: string; fromDate?: string; toDate?: string; upcoming?: boolean }) {
  return useQuery({
    queryKey: ["activity-sessions", filters],
    queryFn: async () => {
      return sortSessionsByDate(await fetchAllRows<ActivitySession>(
        (after) => backendApi.get("/activities/sessions/list", {
          params: {
            ...filters,
            ...(filters?.upcoming ? { upcoming: "true" } : {}),
            limit: 100,
            ...(after ? { after } : {}),
          },
        }),
        { resource: "Upcoming activity sessions", maxRows: 10_000 },
      ));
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
      const route = `/activities/${activityId}/sessions`;
      const { data } = await runKeyedActivityMutation(route, session, (config) => backendApi.post(route, session, config));
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_created", entityType: "activity_session", entityId: (data?.data ?? data)?.id,
        details: { activityId, date: session.session_date },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      toast({ title: "Session scheduled successfully" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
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
      const route = `/activities/sessions/${id}/cancel`;
      const { data } = await runKeyedActivityMutation(route, { reason }, (config) => backendApi.post(route, { reason }, config));
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_cancelled", entityType: "activity_session", entityId: id,
        details: { reason },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      toast({ title: "Session cancelled" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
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
      const route = `/activities/sessions/${id}/attendance`;
      const { data } = await runKeyedActivityMutation(route, { attendees }, (config) => backendApi.post(route, { attendees }, config));
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.attendance_recorded", entityType: "activity_session", entityId: id,
        details: { attendeeCount: attendees.length },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      toast({ title: "Attendance recorded" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
    },
    onError: () => { toast({ title: "Failed to record attendance", variant: "destructive" }); },
  });
}
