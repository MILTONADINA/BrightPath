/**
 * Extra-Curricular - activities and participation
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { Activity, ActivityParticipation } from './types';

export function useActivities(filters?: { category?: string; status?: string; search?: string }) {
  return useQuery({
    queryKey: ["activities", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.category) params.append("category", filters.category);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.search) params.append("search", filters.search);
      const { data } = await backendApi.get(`/activities?${params}`);
      // backendApi unwraps the {success,data} envelope; /activities is paginated
      // ({data,meta}) so tolerate both a bare array and the inner object.
      return (Array.isArray(data) ? data : (data?.data ?? [])) as Activity[];
    },
  });
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: ["activity", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/${id}`);
      return (data?.data ?? data ?? null) as Activity;
    },
    enabled: !!id,
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (activity: Partial<Activity>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "extra_curricular_activities");
      // R51-02: map the legacy form fields (name/category/schedule) to the
      // schema-aligned CreateActivityDto (activity_name/activity_type/
      // meeting_schedule); the old raw body 400'd against forbidNonWhitelisted.
      const { data } = await backendApi.post("/activities", {
        activity_name: activity.name,
        activity_type: activity.category,
        description: activity.description,
        meeting_schedule: activity.schedule,
        location: activity.location,
        max_participants: activity.max_participants,
      });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.created", entityType: "activity", entityId: (data?.data ?? data)?.id,
        details: { name: activity.name },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Activity created successfully" });
    },
    onError: () => { toast({ title: "Failed to create activity", variant: "destructive" }); },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Activity> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "extra_curricular_activities", id);
      const response = await backendApi.patch(`/activities/${id}`, data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.updated", entityType: "activity", entityId: id,
        details: { updates: Object.keys(data) },
      });
      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Activity updated successfully" });
    },
    onError: () => { toast({ title: "Failed to update activity", variant: "destructive" }); },
  });
}

export function useActivityParticipation(filters?: { activityId?: string; studentId?: string; status?: string }) {
  return useQuery({
    queryKey: ["activity-participation", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.activityId) params.append("activityId", filters.activityId);
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      const { data } = await backendApi.get(`/activities/participation/list?${params}`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as ActivityParticipation[];
    },
  });
}

export function useEnrollInActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ activityId, studentId, role }: { activityId: string; studentId: string; role?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activity_participation");
      const { data } = await backendApi.post(`/activities/${activityId}/enroll`, { studentId, role });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.student_enrolled", entityType: "activity_participation", entityId: (data?.data ?? data)?.id,
        details: { activityId, studentId },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Student enrolled successfully" });
    },
    onError: () => { toast({ title: "Failed to enroll student", variant: "destructive" }); },
  });
}

export function useUnenrollFromActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (participationId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "activity_participation", participationId);
      const { data } = await backendApi.delete(`/activities/participation/${participationId}`);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.student_unenrolled", entityType: "activity_participation", entityId: participationId,
        details: { unenrolled: true },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["activities-stats"] });
      toast({ title: "Student unenrolled" });
    },
    onError: () => { toast({ title: "Failed to unenroll student", variant: "destructive" }); },
  });
}
