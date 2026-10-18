/**
 * Extra-Curricular - houses, house points, student activities, stats
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { House, HousePoints, Activity, ActivitiesStats } from './types';

export function useHouses() {
  return useQuery({
    queryKey: ["houses"],
    queryFn: async () => {
      const { data } = await backendApi.get("/activities/houses/list");
      // R71-02: backendApi already unwraps the {success,data} envelope, so `data`
      // is the bare array — tolerate both shapes (the useTvet/activities pattern).
      return (Array.isArray(data) ? data : (data?.data ?? [])) as House[];
    },
  });
}

export function useCreateHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (house: Partial<House>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "houses");
      // Send only the columns the backend DTO whitelists. organization_id is
      // derived server-side from the JWT tenant; the houses FK is
      // house_master_id (the staff patron) — never patron_staff_id/id/tenant_id.
      const payload = {
        name: house.name,
        color: house.color,
        motto: house.motto,
        house_master_id: house.patron_staff_id,
      };
      const { data } = await backendApi.post("/activities/houses", payload);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.created", entityType: "house", entityId: (data?.data ?? data)?.id,
        details: { name: house.name },
      });
      return data?.data ?? data;
    },
    onSuccess: () => {
      toast({ title: "House created successfully" });
      return queryClient.invalidateQueries({ queryKey: ["houses"] });
    },
    onError: () => { toast({ title: "Failed to create house", variant: "destructive" }); },
  });
}

export function useUpdateHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<House> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "houses", id);
      // Send only the columns UpdateHouseDto whitelists (the global
      // ValidationPipe runs forbidNonWhitelisted, so raw House fields like
      // tenant_id/_count/head_student_id would 400). Drop undefined keys so a
      // partial edit only patches provided fields, and map the staff patron to
      // house_master_id — the real FK — mirroring the create path.
      const payload: Record<string, unknown> = {};
      if (data.name !== undefined) payload.name = data.name;
      if (data.color !== undefined) payload.color = data.color;
      if (data.motto !== undefined) payload.motto = data.motto;
      if (data.patron_staff_id !== undefined) payload.house_master_id = data.patron_staff_id;
      const response = await backendApi.patch(`/activities/houses/${id}`, payload);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.updated", entityType: "house", entityId: id,
        details: { updates: Object.keys(payload) },
      });
      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      toast({ title: "House updated successfully" });
      return queryClient.invalidateQueries({ queryKey: ["houses"] });
    },
    onError: () => { toast({ title: "Failed to update house", variant: "destructive" }); },
  });
}

export function useAssignStudentToHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { studentId: string; houseId: string; academicYearId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "student_house_assignments");
      const response = await backendApi.post("/activities/houses/assign", data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.student_assigned", entityType: "student_house_assignment",
        details: { studentId: data.studentId, houseId: data.houseId },
      });
      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      toast({ title: "Student assigned to house" });
      return queryClient.invalidateQueries({ queryKey: ["houses"] });
    },
    onError: () => { toast({ title: "Failed to assign student", variant: "destructive" }); },
  });
}

export function useHousePointsLeaderboard(academicYearId?: string) {
  return useQuery({
    queryKey: ["house-points-leaderboard", academicYearId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (academicYearId) params.append("academicYearId", academicYearId);
      const { data } = await backendApi.get(`/activities/houses/leaderboard?${params}`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as {
        house: House;
        totalPoints: number;
      }[];
    },
  });
}

export function useHousePointsHistory(houseId: string) {
  return useQuery({
    queryKey: ["house-points-history", houseId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/houses/${houseId}/points-history`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as HousePoints[];
    },
    enabled: !!houseId,
  });
}

export function useAwardHousePoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ houseId, academicYearId: _academicYearId, ...body }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "house_points");
      // AwardHousePointsDto whitelists only studentId/points/reason/category; the
      // global ValidationPipe runs forbidNonWhitelisted, so academicYearId must be
      // stripped or the request 400s. The backend ignores it anyway.
      const response = await backendApi.post(`/activities/houses/${houseId}/points`, body);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.points_awarded", entityType: "house_points",
        details: { houseId, points: body.points, reason: body.reason },
      });
      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      toast({ title: "Points awarded" });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] }),
        queryClient.invalidateQueries({ queryKey: ["house-points-history"] }),
      ]);
    },
    onError: () => { toast({ title: "Failed to award points", variant: "destructive" }); },
  });
}

export function useDeductHousePoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ houseId, academicYearId: _academicYearId, ...body }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "house_points");
      // AwardHousePointsDto (shared by /deduct) whitelists only
      // studentId/points/reason/category; strip academicYearId or
      // forbidNonWhitelisted 400s. The backend ignores it anyway.
      const response = await backendApi.post(`/activities/houses/${houseId}/deduct`, body);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.points_deducted", entityType: "house_points",
        details: { houseId, points: body.points, reason: body.reason },
      });
      return response.data?.data ?? response.data;
    },
    onSuccess: () => {
      toast({ title: "Points deducted" });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] }),
        queryClient.invalidateQueries({ queryKey: ["house-points-history"] }),
      ]);
    },
    onError: () => { toast({ title: "Failed to deduct points", variant: "destructive" }); },
  });
}

export function useStudentActivities(studentId: string) {
  return useQuery({
    queryKey: ["student-activities", studentId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/students/${studentId}`);
      return (data?.activities ? data : (data?.data ?? { activities: [], house: undefined })) as {
        activities: (Activity & { role: string; enrolledAt: string })[];
        house?: House;
      };
    },
    enabled: !!studentId,
  });
}

export function useActivitiesStats() {
  return useQuery({
    queryKey: ["activities-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/activities/stats/overview");
      // backendApi unwraps the {success,data} envelope.
      return (data?.data ?? data ?? null) as ActivitiesStats;
    },
  });
}
