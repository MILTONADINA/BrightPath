/**
 * React Query Hooks for Activities Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as activitiesApi from '@/lib/api/activities';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Activity, ActivityParticipant, ActivitySession, CreateActivityInput } from '@/lib/api/activities';

// Queries
export function useActivities(type?: activitiesApi.Activity['activity_type']) { return useQuery({ queryKey: ['activities', type], queryFn: () => activitiesApi.fetchActivities(type) }); }
export function useActivity(id: string) { return useQuery({ queryKey: ['activities', id], queryFn: () => activitiesApi.fetchActivityById(id), enabled: !!id }); }
export function useActivityParticipants(activityId: string) { return useQuery({ queryKey: ['activity-participants', activityId], queryFn: () => activitiesApi.fetchActivityParticipants(activityId), enabled: !!activityId }); }
export function useActivityStats() { return useQuery({ queryKey: ['activity-stats'], queryFn: activitiesApi.getActivityStats }); }

// Mutations
export function useCreateActivity() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: activitiesApi.CreateActivityInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activities");
      const result = await activitiesApi.createActivity(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity.created", entityType: "activity", entityId: result?.id, details: { name: input.activity_name } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['activities'] }); toast.success('Activity created successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create activity'); },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<activitiesApi.CreateActivityInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activities", id);
      const result = await activitiesApi.updateActivity(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity.updated", entityType: "activity", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['activities'] }); toast.success('Activity updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update activity'); },
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "activities", id);
      const result = await activitiesApi.deleteActivity(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity.deleted", entityType: "activity", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['activities'] }); toast.success('Activity deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete activity'); },
  });
}

export function useEnrollStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ activityId, studentId, role }: { activityId: string; studentId: string; role?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_participants");
      const result = await activitiesApi.enrollStudent(activityId, studentId, role);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity.student_enrolled", entityType: "activity_participant", details: { activityId, studentId, role } });
      return result;
    },
    onSuccess: () => { void Promise.all([queryClient.invalidateQueries({ queryKey: ['activities'] }), queryClient.invalidateQueries({ queryKey: ['activity-participants'] })]); toast.success('Student enrolled'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to enroll student'); },
  });
}

export function useUnenrollStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ activityId, studentId }: { activityId: string; studentId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_participants");
      // The backend unenrolls by participation id; resolve it for this activity/student pair.
      const participations = await activitiesApi.fetchActivityParticipants(activityId, studentId);
      if (participations.length === 0) throw new Error("Student is not enrolled in this activity");
      const result = await Promise.all(participations.map((p) => activitiesApi.unenrollStudent(p.id)));
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity.student_unenrolled", entityType: "activity_participant", details: { activityId, studentId } });
      return result;
    },
    onSuccess: () => { void Promise.all([queryClient.invalidateQueries({ queryKey: ['activities'] }), queryClient.invalidateQueries({ queryKey: ['activity-participants'] })]); toast.success('Student unenrolled'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to unenroll student'); },
  });
}

export function useCreateActivitySession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (session: Parameters<typeof activitiesApi.createActivitySession>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activity_sessions");
      const result = await activitiesApi.createActivitySession(session);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "activity_session.created", entityType: "activity_session", entityId: result?.id, details: { activityId: session.activity_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['activities'] }); toast.success('Session created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create session'); },
  });
}
