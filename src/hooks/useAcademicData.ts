import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";

interface ApiError {
    message?: string;
}

type AcademicYear = Database["public"]["Tables"]["academic_years"]["Row"];
type AcademicYearInsert =
  Database["public"]["Tables"]["academic_years"]["Insert"];
type Term = Database["public"]["Tables"]["terms"]["Row"];
type TermInsert = Database["public"]["Tables"]["terms"]["Insert"];
type Program = Database["public"]["Tables"]["programs"]["Row"];
type ProgramInsert = Database["public"]["Tables"]["programs"]["Insert"];
type ClassSection = Database["public"]["Tables"]["classes"]["Row"];
type ClassSectionInsert =
  Database["public"]["Tables"]["classes"]["Insert"];
type Course = Database["public"]["Tables"]["courses"]["Row"];
type CourseInsert = Database["public"]["Tables"]["courses"]["Insert"];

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

      // Get school_id from profile or fetch from schools table (legacy logic preserved for payload)
      let schoolId = profile.school_id;

      if (!schoolId) {
        const { data: schoolData, error: schoolError } = await supabase
          .from("schools")
          .select("id")
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        if (schoolError) throw new Error(`Failed to fetch school: ${schoolError.message}`);
        if (!schoolData) throw new Error("No school found for this tenant. Please complete organization setup first.");
        schoolId = schoolData.id;
      }

      // Construct payload with manual injection as backend years service doesn't auto-scope fully yet
      const payload = {
        ...data,
        tenant_id: profile.tenant_id,
        school_id: schoolId,
      };

      const { data: result } = await backendApi.post("/academic/years", payload);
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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AcademicYear>;
    }) => {
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      const { data: result } = await backendApi.patch(`/academic/years/${id}`, data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      await backendApi.delete(`/academic/years/${id}`);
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
      if (!profile?.tenant_id) throw new Error("Missing tenant information");

      const payload = { ...data, tenant_id: profile.tenant_id };
      const { data: result } = await backendApi.post("/academic/terms", payload);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      const { data: result } = await backendApi.patch(`/academic/terms/${id}`, data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      await backendApi.delete(`/academic/terms/${id}`);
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
    mutationFn: async (
      data: Omit<ProgramInsert, "school_id" | "tenant_id">
    ) => {
      if (!profile?.tenant_id) throw new Error("Missing tenant information");

      // Backend will handle school_id lookup from profile/user
      const { data: result } = await backendApi.post("/academic/programs", data);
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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Program>;
    }) => {
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      const { data: result } = await backendApi.patch(`/academic/programs/${id}`, data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      await backendApi.delete(`/academic/programs/${id}`);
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
      if (!profile?.tenant_id) throw new Error("Missing tenant information");

      const { data: result } = await backendApi.post("/classes", data);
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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<ClassSection>;
    }) => {
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      const { data: result } = await backendApi.patch(`/classes/${id}`, data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      await backendApi.delete(`/classes/${id}`);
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
      if (!profile?.tenant_id) throw new Error("Missing tenant information");

      const { data: result } = await backendApi.post("/academic/courses", data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      const { data: result } = await backendApi.patch(`/academic/courses/${id}`, data);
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
      if (!profile?.tenant_id) throw new Error("User profile not loaded");

      await backendApi.delete(`/academic/courses/${id}`);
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
