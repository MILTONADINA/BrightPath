import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

interface ApiError {
    message?: string;
}

// Local type definitions (derived from database schema)
interface AcademicYear {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

type AcademicYearInsert = Omit<AcademicYear, 'id' | 'created_at' | 'updated_at'>;

interface Term {
  id: string;
  tenant_id: string;
  academic_year_id: string;
  name: string;
  term_number?: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

type TermInsert = Omit<Term, 'id' | 'created_at' | 'updated_at'>;

interface Program {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string | null;
  level: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

type ProgramInsert = Omit<Program, 'id' | 'created_at' | 'updated_at'>;

interface ClassSection {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string | null;
  grade_level_id: string | null;
  program_id: string | null;
  capacity: number | null;
  academic_year_id: string | null;
  created_at: string;
  updated_at: string;
}

type ClassSectionInsert = Omit<ClassSection, 'id' | 'created_at' | 'updated_at'>;

interface Course {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string;
  description: string | null;
  credits: number | null;
  department_id: string | null;
  created_at: string;
  updated_at: string;
}

type CourseInsert = Omit<Course, 'id' | 'created_at' | 'updated_at'>;

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

export function useAcademicYears() {
  const { profile } = useAuth(); // authentication is handled via session, but we keep profile for consistency check if needed

  return useQuery({
    queryKey: ["academic_years", profile?.school_id],
    queryFn: async () => {
      // We can rely on backendApi scoped queries, but keeping enable check is good
      const { data } = await backendApi.get("/academic/years");
      return Array.isArray(data) ? (data as AcademicYear[]) : [];
    },
    enabled: !!profile?.school_id, // Keep enabled check to ensure we have context
  });
}

export function useCreateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      data: Omit<AcademicYearInsert, "tenant_id" | "school_id">
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      await requirePermission(profile.id, "create", "academic_years");

      let schoolId = profile.school_id;
      if (!schoolId) {
        schoolId = await enrollmentsApi.fetchSchoolIdByTenant(profile.tenant_id);
        if (!schoolId) throw new Error("No school found for this tenant.");
      }

      const payload = { ...data, tenant_id: profile.tenant_id, school_id: schoolId };
      const { data: result } = await backendApi.post("/academic/years", payload);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.created",
        entityType: "academic_year",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create academic year: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AcademicYear> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("User profile not loaded");

      await requirePermission(profile.id, "update", "academic_years", id);

      const { data: result } = await backendApi.patch(`/academic/years/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.updated",
        entityType: "academic_year",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update academic year: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("User profile not loaded");

      await requirePermission(profile.id, "delete", "academic_years", id);

      await backendApi.delete(`/academic/years/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.deleted",
        entityType: "academic_year",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year deleted successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete academic year: ${err.message || "Unknown error"}`);
    },
  });
}

// ============================================================================
// TERMS
// ============================================================================

export function useTerms(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["terms", profile?.tenant_id, academicYearId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params: Record<string, unknown> = {};
      if (academicYearId) params.academic_year_id = academicYearId;

      const { data } = await backendApi.get("/academic/terms", { params });
      return Array.isArray(data) ? (data as Term[]) : [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<TermInsert, "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "terms");

      const payload = { ...data, tenant_id: profile.tenant_id };
      const { data: result } = await backendApi.post("/academic/terms", payload);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.created",
        entityType: "term",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["terms"] });
      toast.success("Term created successfully");
    },
    onError: (error) => {
      toast.error(`Failed to create term: ${error.message}`);
    },
  });
}

export function useUpdateTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Term> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "terms", id);

      const { data: result } = await backendApi.patch(`/academic/terms/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.updated",
        entityType: "term",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["terms"] });
      toast.success("Term updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update term: ${error.message}`);
    },
  });
}

export function useDeleteTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "terms", id);

      await backendApi.delete(`/academic/terms/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.deleted",
        entityType: "term",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["terms"] });
      toast.success("Term deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete term: ${error.message}`);
    },
  });
}

// ============================================================================
// PROGRAMS
// ============================================================================

export function usePrograms() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["programs", profile?.school_id],
    queryFn: async () => {
      const { data } = await backendApi.get("/academic/programs");
      return Array.isArray(data) ? (data as Program[]) : [];
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ProgramInsert, "school_id" | "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "programs");

      const { data: result } = await backendApi.post("/academic/programs", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.created",
        entityType: "program",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name, level: data.level },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create program: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Program> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "programs", id);

      const { data: result } = await backendApi.patch(`/academic/programs/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.updated",
        entityType: "program",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update program: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "programs", id);

      await backendApi.delete(`/academic/programs/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.deleted",
        entityType: "program",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program deleted successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete program: ${err.message || "Unknown error"}`);
    },
  });
}

// ============================================================================
// CLASS SECTIONS
// ============================================================================

import { ClassSectionWithProgram, CourseWithDetails } from "@/types/database";

export function useClassSections(programId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_sections", profile?.tenant_id, programId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params: Record<string, unknown> = {};
      if (programId) params.program_id = programId;

      const { data } = await backendApi.get("/classes", { params });
      return Array.isArray(data) ? (data as ClassSectionWithProgram[]) : [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ClassSectionInsert, "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "class_sections");

      const { data: result } = await backendApi.post("/classes", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.created",
        entityType: "class_section",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create class section: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ClassSection> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "class_sections", id);

      const { data: result } = await backendApi.patch(`/classes/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.updated",
        entityType: "class_section",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update class section: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "class_sections", id);

      await backendApi.delete(`/classes/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.deleted",
        entityType: "class_section",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section deleted successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete class section: ${err.message || "Unknown error"}`);
    },
  });
}

// ============================================================================
// COURSES
// ============================================================================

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
