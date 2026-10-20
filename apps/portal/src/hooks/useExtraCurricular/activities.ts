/**
 * Extra-Curricular - activities and participation
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { fetchAllRows } from "@/lib/api/pagination";
import { sortRows } from "@/lib/api/row-order";
import type { Activity, ActivityParticipation } from './types';

// R71-04: the backend read path (findAllActivities/findActivityById) returns raw
// extra_curricular_activities rows keyed activity_name/activity_type/
// meeting_schedule/max_members, but the Activity contract (and every consumer, e.g.
// ExtraCurricularActivities.tsx) reads name/category/schedule/max_participants.
// Reverse-map the columns here — the inverse of the create path's name→activity_name
// mapping — so the list/detail render instead of showing blank rows. Raw fields are
// retained for backward compat.
function normalizeActivity<T extends Record<string, unknown>>(row: T): T & Activity {
  return {
    ...row,
    name: (row.name ?? row.activity_name) as string,
    category: (row.category ?? row.activity_type) as string,
    schedule: (row.schedule ?? row.meeting_schedule) as string | undefined,
    max_participants: (row.max_participants ?? row.max_members) as number | undefined,
  } as T & Activity;
}

export function useActivities(filters?: { category?: string; status?: string; search?: string }) {
  return useQuery({
    queryKey: ["activities", filters],
    queryFn: async () => {
      const rows = await fetchAllRows<Record<string, unknown>>(
        (after) => backendApi.get("/activities", {
          params: { ...filters, limit: 100, ...(after ? { after } : {}) },
        }),
        { resource: "Extra-curricular activities", maxRows: 10_000 },
      );
      // Keyset pages arrive by id; the screen lists activities alphabetically.
      return sortRows(rows, (row) => row.activity_name as string).map(normalizeActivity) as Activity[];
    },
  });
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: ["activity", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/${id}`);
      const row = (data?.data ?? data ?? null) as Record<string, unknown> | null;
      return (row ? normalizeActivity(row) : null) as Activity;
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
      toast({ title: "Activity created successfully" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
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
      toast({ title: "Activity updated successfully" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
    },
    onError: () => { toast({ title: "Failed to update activity", variant: "destructive" }); },
  });
}

export function useActivityParticipation(filters?: { activityId?: string; studentId?: string; status?: string }) {
  return useQuery({
    queryKey: ["activity-participation", filters],
    queryFn: async () => {
      const rows = await fetchAllRows<ActivityParticipation>(
        (after) => backendApi.get("/activities/participation/list", {
          params: { ...filters, limit: 100, ...(after ? { after } : {}) },
        }),
        { resource: "Activity participation", maxRows: 10_000 },
      );
      return sortRows(rows, (row) => (row as { joined_date?: string }).joined_date, "desc");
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
      toast({ title: "Student enrolled successfully" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity-participation"] }),
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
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
      toast({ title: "Student unenrolled" });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["activity-participation"] }),
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
        queryClient.invalidateQueries({ queryKey: ["activities-stats"] }),
      ]);
    },
    onError: () => { toast({ title: "Failed to unenroll student", variant: "destructive" }); },
  });
}
