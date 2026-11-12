/**
 * Courses hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { CourseWithDetails, CoursePayload } from "@/types/database";
import type { ApiError } from "./types";
import {
  fetchCoursePageWithRelations,
  fetchCoursesWithRelations,
  type CoursePageParams,
} from "@/lib/api/classes";

export function useCourses(programId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["courses", profile?.tenant_id, programId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const courses: CourseWithDetails[] = await fetchCoursesWithRelations({ programId });
      return courses;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCoursePage(params: CoursePageParams) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["course-page", profile?.tenant_id, params],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      const page = await fetchCoursePageWithRelations(params);
      const data: CourseWithDetails[] = page.data;
      return { ...page, data };
    },
    enabled: !!profile?.tenant_id,
  });
}

/** Overall tenant catalogue count, independent of management search/page state. */
export function useCourseCount() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["course-count", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      return (await fetchCoursePageWithRelations({ page: 1, limit: 1 })).meta.total;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: CoursePayload) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "courses");

      const { data: result } = await backendApi.post("/academic/courses", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course.created",
        entityType: "course",
        entityId: (result as { id?: string })?.id,
        details: { name: data.course_name, code: data.course_code },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Course created successfully");
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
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
    mutationFn: async ({ id, data }: { id: string; data: Partial<CoursePayload> }) => {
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
      toast.success("Course updated successfully");
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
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
      toast.success("Course deleted successfully");
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to delete course: ${message}`);
    },
  });
}
