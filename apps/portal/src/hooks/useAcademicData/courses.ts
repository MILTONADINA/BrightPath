/**
 * Courses hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { CourseWithDetails } from "@/types/database";
import type { Course, CourseInsert, ApiError } from "./types";

export function useCourses(programId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["courses", profile?.tenant_id, programId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params: Record<string, unknown> = {};
      if (programId) params.program_id = programId;

      const { data } = await backendApi.get("/academic/courses", { params });
      return Array.isArray(data) ? (data as CourseWithDetails[]) : [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<CourseInsert, "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "courses");

      const { data: result } = await backendApi.post("/academic/courses", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course.created",
        entityType: "course",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name, code: data.code },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create course: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Course> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "courses", id);

      const { data: result } = await backendApi.patch(`/academic/courses/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course.updated",
        entityType: "course",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update course: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "courses", id);

      await backendApi.delete(`/academic/courses/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course.deleted",
        entityType: "course",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course deleted successfully");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to delete course: ${message}`);
    },
  });
}
