import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AcademicYear = Database["public"]["Tables"]["academic_years"]["Row"];
type AcademicYearInsert =
  Database["public"]["Tables"]["academic_years"]["Insert"];
type Term = Database["public"]["Tables"]["terms"]["Row"];
type TermInsert = Database["public"]["Tables"]["terms"]["Insert"];
type Program = Database["public"]["Tables"]["programs"]["Row"];
type ProgramInsert = Database["public"]["Tables"]["programs"]["Insert"];
type ClassSection = Database["public"]["Tables"]["class_sections"]["Row"];
type ClassSectionInsert =
  Database["public"]["Tables"]["class_sections"]["Insert"];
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
        .select(
          `
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `
        )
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
    mutationFn: async (
      data: Omit<AcademicYearInsert, "tenant_id" | "school_id">
    ) => {
      if (!profile?.tenant_id || !profile?.school_id || !profile?.id) {
        throw new Error("Missing tenant or school information");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "academic_years");

      const { data: result, error } = await supabase
        .from("academic_years")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
        })
        .select(
          `
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `
        )
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create academic year");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_academic_year",
        entity_type: "academic_year",
        entity_id: result.id,
        description: `Academic year created: ${data.name}`,
        metadata: {
          name: data.name,
          start_date: data.start_date,
          end_date: data.end_date,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AcademicYear>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "academic_years", id);

      // Get old values for audit log
      const { data: oldYear } = await supabase
        .from("academic_years")
        .select("name, is_current")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("academic_years")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select(
          `
          id,
          tenant_id,
          school_id,
          name,
          start_date,
          end_date,
          is_current,
          created_at
        `
        )
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Academic year not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_academic_year",
        entity_type: "academic_year",
        entity_id: id,
        description: `Academic year updated: ${oldYear?.name || "Unknown"}`,
        old_values: oldYear
          ? { name: oldYear.name, is_current: oldYear.is_current }
          : undefined,
        new_values: { name: result.name, is_current: result.is_current },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "academic_years", id);

      // Get academic year data before deletion for audit
      const { data: academicYear } = await supabase
        .from("academic_years")
        .select("name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("academic_years")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_academic_year",
        entity_type: "academic_year",
        entity_id: id,
        description: `Academic year deleted: ${
          academicYear?.name || "Unknown"
        }`,
        metadata: {
          name: academicYear?.name,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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

      let query = supabase
        .from("terms")
        .select(
          `
        id,
        academic_year_id,
        term_number,
        name,
        start_date,
        end_date,
        is_current,
        created_at
      `
        )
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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "terms");

      const { data: result, error } = await supabase
        .from("terms")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        })
        .select(
          `
          id,
          name,
          start_date,
          end_date,
          academic_year_id,
          term_number,
          is_current,
          created_at
        `
        )
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create term");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_term",
        entity_type: "term",
        entity_id: result.id,
        description: `Term created: ${data.name}`,
        metadata: {
          name: data.name,
          term_number: data.term_number,
          academic_year_id: data.academic_year_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "terms", id);

      // Get old values for audit log
      const { data: oldTerm } = await supabase
        .from("terms")
        .select("name, is_current")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("terms")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select(
          `
          id,
          name,
          start_date,
          end_date,
          academic_year_id,
          term_number,
          is_current,
          created_at
        `
        )
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Term not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_term",
        entity_type: "term",
        entity_id: id,
        description: `Term updated: ${oldTerm?.name || "Unknown"}`,
        old_values: oldTerm
          ? { name: oldTerm.name, is_current: oldTerm.is_current }
          : undefined,
        new_values: { name: result.name, is_current: result.is_current },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "terms", id);

      // Get term data before deletion for audit
      const { data: term } = await supabase
        .from("terms")
        .select("name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("terms")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_term",
        entity_type: "term",
        entity_id: id,
        description: `Term deleted: ${term?.name || "Unknown"}`,
        metadata: {
          name: term?.name,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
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
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("programs")
        .select(
          `
          id,
          school_id,
          name,
          level,
          duration_years,
          created_at
        `
        )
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
    mutationFn: async (
      data: Omit<ProgramInsert, "school_id" | "tenant_id">
    ) => {
      if (!profile?.school_id || !profile?.tenant_id || !profile?.id) {
        throw new Error("Missing school or tenant information");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "programs");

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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_program",
        entity_type: "program",
        entity_id: result.id,
        description: `Program created: ${data.name}`,
        metadata: {
          name: data.name,
          code: data.code,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Program>;
    }) => {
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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_program",
        entity_type: "program",
        entity_id: id,
        description: `Program updated: ${oldProgram?.name || "Unknown"}`,
        old_values: oldProgram
          ? { name: oldProgram.name, code: oldProgram.code }
          : undefined,
        new_values: { name: result.name, code: result.code },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "programs", id);

      // Get program data before deletion for audit
      const { data: program } = await supabase
        .from("programs")
        .select("name, code")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("programs")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_program",
        entity_type: "program",
        entity_id: id,
        description: `Program deleted: ${program?.name || "Unknown"} (${
          program?.code || "Unknown"
        })`,
        metadata: {
          name: program?.name,
          code: program?.code,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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

import { ClassSectionWithProgram, CourseWithDetails } from "@/types/database";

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
      return data as ClassSectionWithProgram[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ClassSectionInsert, "tenant_id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "class_sections");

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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_class_section",
        entity_type: "class_section",
        entity_id: result.id,
        description: `Class section created: ${data.name}`,
        metadata: {
          name: data.name,
          program_id: data.program_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<ClassSection>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "class_sections", id);

      // Get old values for audit log
      const { data: oldSection } = await supabase
        .from("class_sections")
        .select("name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("class_sections")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Class section not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_class_section",
        entity_type: "class_section",
        entity_id: id,
        description: `Class section updated: ${oldSection?.name || "Unknown"}`,
        old_values: oldSection ? { name: oldSection.name } : undefined,
        new_values: { name: result.name },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "class_sections", id);

      // Get class section data before deletion for audit
      const { data: classSection } = await supabase
        .from("class_sections")
        .select("name")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("class_sections")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_class_section",
        entity_type: "class_section",
        entity_id: id,
        description: `Class section deleted: ${
          classSection?.name || "Unknown"
        }`,
        metadata: {
          name: classSection?.name,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
      return data as CourseWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<CourseInsert, "tenant_id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "courses");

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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_course",
        entity_type: "course",
        entity_id: result.id,
        description: `Course created: ${data.name}`,
        metadata: {
          name: data.name,
          code: data.code,
          program_id: data.program_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "courses", id);

      // Get old values for audit log
      const { data: oldCourse } = await supabase
        .from("courses")
        .select("name, code")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("courses")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Course not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_course",
        entity_type: "course",
        entity_id: id,
        description: `Course updated: ${oldCourse?.name || "Unknown"}`,
        old_values: oldCourse
          ? { name: oldCourse.name, code: oldCourse.code }
          : undefined,
        new_values: { name: result.name, code: result.code },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "courses", id);

      // Get course data before deletion for audit
      const { data: course } = await supabase
        .from("courses")
        .select("name, code")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_course",
        entity_type: "course",
        entity_id: id,
        description: `Course deleted: ${course?.name || "Unknown"} (${
          course?.code || "Unknown"
        })`,
        metadata: {
          name: course?.name,
          code: course?.code,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
