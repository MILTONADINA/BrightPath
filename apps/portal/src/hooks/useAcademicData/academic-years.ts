/**
 * Academic Years hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { fetchAcademicYearRows } from "@/lib/api/academic-list-pages";
import { fetchYearChoices } from "@/lib/api/academic-choices";
import type { ClassFormAccess } from "@/hooks/useClassFormAccess";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { AcademicYear, AcademicYearInsert, ApiError } from "./types";
import { assertRowCeiling } from '@/lib/api/bounded-rows';

/** Every page of the school's year choices (the stored-grant read). */
async function yearChoiceRows(): Promise<AcademicYear[]> {
  const rows: AcademicYear[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchYearChoices(cursor);
    assertRowCeiling('Academic years', rows.length, page.data.length);
    rows.push(...(page.data as unknown as AcademicYear[]));
    cursor = page.meta.nextCursor ?? undefined;
  } while (cursor);
  return rows;
}

export function useAcademicYears(form?: ClassFormAccess) {
  const { profile } = useAuth(); // authentication is handled via session, but we keep profile for consistency check if needed

  return useQuery({
    queryKey: ["academic_years", profile?.school_id, ...(form?.granted ? ["form"] : [])],
    queryFn: async () => {
      // We can rely on backendApi scoped queries, but keeping enable check is good
      return form?.granted ? yearChoiceRows() : fetchAcademicYearRows<AcademicYear>();
    },
    // Keep the school check to ensure we have context.
    enabled: !!profile?.school_id && (form?.ready ?? true),
  });
}

export function useCreateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  type Submission = Omit<AcademicYearInsert, "tenant_id" | "school_id">;
  const mutation = useMutation({
    mutationFn: async (
      { data, intent_id }: { data: Submission; intent_id: string }
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      // The server's calendar capability grant is authoritative. Never send
      // tenant/school/status fields from the form to this closed DTO.
      const payload = {
        intent_id,
        name: data.name,
        start_date: data.start_date,
        end_date: data.end_date,
        is_current: data.is_current ?? false,
      };
      const { data: result } = await backendApi.post("/academic/calendar-years", payload);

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
      toast.success("Academic year created successfully");
      void queryClient.invalidateQueries({ queryKey: ["academic_years"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create academic year: ${err.message || "Unknown error"}`);
    },
  });

  // Allocate outside mutationFn: automatic retries reuse the same variables;
  // each new user submission receives its own durable intent.
  return {
    ...mutation,
    mutate: (data: Submission, options?: Parameters<typeof mutation.mutate>[1]) =>
      mutation.mutate({ data, intent_id: crypto.randomUUID() }, options),
    mutateAsync: (data: Submission, options?: Parameters<typeof mutation.mutateAsync>[1]) =>
      mutation.mutateAsync({ data, intent_id: crypto.randomUUID() }, options),
  };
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
      toast.success("Academic year updated successfully");
      void queryClient.invalidateQueries({ queryKey: ["academic_years"] });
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
      toast.success("Academic year deleted successfully");
      void queryClient.invalidateQueries({ queryKey: ["academic_years"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete academic year: ${err.message || "Unknown error"}`);
    },
  });
}
