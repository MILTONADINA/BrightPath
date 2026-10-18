/**
 * Programs hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { Program, ApiError } from "./types";
import { fetchAllAcademicPrograms } from "@/lib/api/academic-program-pages";

/**
 * Backend `programs` rows use program_name/program_code/program_type, but this
 * simple academic-structure form models a program as { name, level,
 * duration_years }. The two shapes are bridged here so the form's create/edit
 * round-trips against the CreateProgramDto/UpdateProgramDto contract (the POST
 * runs under whitelist + forbidNonWhitelisted, so unknown name/level/school_id
 * fields 400 and the required program_* fields must be supplied).
 */
interface BackendProgramRow {
  id: string;
  program_name?: string | null;
  program_code?: string | null;
  program_type?: string | null;
  duration_years?: number | null;
}

interface SimpleProgramForm {
  name: string;
  level: string;
  duration_years: number;
}

/** Generate a deterministic-ish code from a name (uppercase, alnum, capped). */
function deriveProgramCode(name: string): string {
  const slug = name.replace(/[^a-zA-Z0-9]+/g, "").toUpperCase().slice(0, 8);
  return `${slug || "PROG"}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

/** Maps the backend program row onto the simple { name, level, duration_years } shape the form reads. */
function toSimpleProgram(row: BackendProgramRow): Program {
  return {
    ...(row as unknown as Program),
    id: row.id,
    name: row.program_name ?? "",
    code: row.program_code ?? null,
    level: row.program_type ?? "",
    duration_years: row.duration_years ?? 1,
  } as Program;
}

/** Maps the simple form fields onto the backend CreateProgramDto contract. */
function toCreateProgramDto(form: SimpleProgramForm) {
  return {
    program_name: form.name.trim(),
    program_code: deriveProgramCode(form.name),
    program_type: (form.level || "general").trim(),
    duration_years: form.duration_years,
  };
}

/** Maps a partial form edit onto the backend UpdateProgramDto contract. */
function toUpdateProgramDto(form: Partial<SimpleProgramForm>) {
  const dto: Record<string, unknown> = {};
  if (form.name !== undefined) dto.program_name = form.name.trim();
  if (form.level !== undefined) dto.program_type = (form.level || "general").trim();
  if (form.duration_years !== undefined) dto.duration_years = form.duration_years;
  return dto;
}

export function usePrograms() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["programs", profile?.school_id],
    queryFn: async () => {
      const rows = await fetchAllAcademicPrograms<BackendProgramRow>(
        profile?.school_id ?? undefined,
      );
      return rows.map(toSimpleProgram);
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: SimpleProgramForm) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "programs");

      const { data: result } = await backendApi.post(
        "/academic/programs",
        toCreateProgramDto(data),
      );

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
      toast.success("Program created successfully");
      return queryClient.invalidateQueries({ queryKey: ["programs"] });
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
      data: Partial<SimpleProgramForm>;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "programs", id);

      const dto = toUpdateProgramDto(data);
      const { data: result } = await backendApi.patch(
        `/academic/programs/${id}`,
        dto,
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.updated",
        entityType: "program",
        entityId: id,
        details: { updates: Object.keys(dto) },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Program updated successfully");
      return queryClient.invalidateQueries({ queryKey: ["programs"] });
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
      toast.success("Program deleted successfully");
      return queryClient.invalidateQueries({ queryKey: ["programs"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete program: ${err.message || "Unknown error"}`);
    },
  });
}
