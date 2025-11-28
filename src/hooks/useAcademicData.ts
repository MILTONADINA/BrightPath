import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AcademicYear = Database["public"]["Tables"]["academic_years"]["Row"];
type AcademicYearInsert = Database["public"]["Tables"]["academic_years"]["Insert"];
type Term = Database["public"]["Tables"]["terms"]["Row"];
type TermInsert = Database["public"]["Tables"]["terms"]["Insert"];
type Program = Database["public"]["Tables"]["programs"]["Row"];
type ProgramInsert = Database["public"]["Tables"]["programs"]["Insert"];
type ClassSection = Database["public"]["Tables"]["class_sections"]["Row"];
type ClassSectionInsert = Database["public"]["Tables"]["class_sections"]["Insert"];
type Course = Database["public"]["Tables"]["courses"]["Row"];
type CourseInsert = Database["public"]["Tables"]["courses"]["Insert"];

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

export function useAcademicYears() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["academic_years", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("academic_years")
        .select(`
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `)
        .eq("school_id", profile.school_id)
        .order("start_date", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data as AcademicYear[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<AcademicYearInsert, "tenant_id" | "school_id">) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Missing tenant or school information");
      }

      const { data: result, error } = await supabase
        .from("academic_years")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
        })
        .select(`
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `)
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create academic year");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year created successfully");
    },
    onError: (error) => {
      toast.error(`Failed to create academic year: ${error.message}`);
    },
  });
}

export function useUpdateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AcademicYear> }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("academic_years")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select(`
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `)
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Academic year not found");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update academic year: ${error.message}`);
    },
  });
}

export function useDeleteAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("academic_years")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic_years"] });
      toast.success("Academic year deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete academic year: ${error.message}`);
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

      let query = supabase.from("terms").select(`
        id,
        academic_year_id,
        term_number,
        name,
        start_date,
        end_date,
        is_current,
        created_at
      `)
      .eq("tenant_id", profile.tenant_id);

      if (academicYearId) {
        query = query.eq("academic_year_id", academicYearId);
      }

      const { data, error } = await query
        .order("term_number", { ascending: true })
        .limit(50);

      if (error) throw error;
      return data as Term[];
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

      const { data: result, error } = await supabase
        .from("terms")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        })
        .select(`
          id,
          name,
          start_date,
          end_date,
          academic_year_id,
          term_number,
          is_current,
          created_at
        `)
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create term");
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
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("terms")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select(`
          id,
          name,
          start_date,
          end_date,
          academic_year_id,
          term_number,
          is_current,
          created_at
        `)
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Term not found");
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
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("terms")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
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
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("programs")
        .select(`
          id,
          school_id,
          name,
          level,
          duration_years,
          created_at
        `)
        .eq("school_id", profile.school_id)
        .order("name", { ascending: true })
        .limit(100);

      if (error) throw error;
      return data as Program[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ProgramInsert, "school_id" | "tenant_id">) => {
      if (!profile?.school_id || !profile?.tenant_id) throw new Error("Missing school or tenant information");

      const { data: result, error } = await supabase
        .from("programs")
        .insert({
          ...data,
          school_id: profile.school_id,
          tenant_id: profile.tenant_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create program");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program created successfully");
    },
    onError: (error) => {
      toast.error(`Failed to create program: ${error.message}`);
    },
  });
}

export function useUpdateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Program> }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("programs")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Program not found");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update program: ${error.message}`);
    },
  });
}

export function useDeleteProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("programs")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete program: ${error.message}`);
    },
  });
}

// ============================================================================
// CLASS SECTIONS
// ============================================================================

export function useClassSections(programId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_sections", profile?.tenant_id, programId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("class_sections")
        .select("*, programs(name)")
        .eq("tenant_id", profile.tenant_id);

      if (programId) {
        query = query.eq("program_id", programId);
      }

      const { data, error } = await query.order("name", { ascending: true });

      if (error) throw error;
      return data;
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

      const { data: result, error } = await supabase
        .from("class_sections")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create class section");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section created successfully");
    },
    onError: (error) => {
      toast.error(`Failed to create class section: ${error.message}`);
    },
  });
}

export function useUpdateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ClassSection> }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("class_sections")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Class section not found");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update class section: ${error.message}`);
    },
  });
}

export function useDeleteClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("class_sections")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete class section: ${error.message}`);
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

      let query = supabase
        .from("courses")
        .select("*, programs(name)")
        .eq("tenant_id", profile.tenant_id);

      if (programId) {
        query = query.eq("program_id", programId);
      }

      const { data, error } = await query.order("name", { ascending: true });

      if (error) throw error;
      return data;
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

      const { data: result, error } = await supabase
        .from("courses")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create course");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course created successfully");
    },
    onError: (error) => {
      toast.error(`Failed to create course: ${error.message}`);
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Course> }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { data: result, error } = await supabase
        .from("courses")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Course not found");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update course: ${error.message}`);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete course: ${error.message}`);
    },
  });
}
