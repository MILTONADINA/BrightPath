/**
 * TVET - competency units and assessments
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { CompetencyUnit, CompetencyAssessment } from './types';

/** Matches the backend CreateCompetencyUnitDto field names. */
export interface CreateCompetencyUnitPayload {
  program_id: string;
  unit_code: string;
  unit_title: string;
  description?: string;
  level: number;
  theory_hours?: number;
  practical_hours?: number;
  total_hours: number;
  is_core?: boolean;
  learning_outcomes?: string;
  assessment_criteria?: string;
}

export function useCompetencyUnits(filters?: { programId?: string; level?: string; search?: string; enabled?: boolean }) {
  return useQuery({
    queryKey: ["competency-units", filters?.programId ?? null, filters?.level ?? null, filters?.search ?? null],
    enabled: filters?.enabled !== false,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.programId) params.append("programId", filters.programId);
      if (filters?.level) params.append("level", filters.level);
      if (filters?.search) params.append("search", filters.search);
      const { data } = await backendApi.get(`/tvet/competency-units?${params}`);
      // backendApi unwraps the {success,data} envelope; tolerate both the
      // unwrapped array and a legacy wrapped {data} shape.
      const rows = (Array.isArray(data) ? data : (data?.data ?? [])) as Array<
        Record<string, unknown>
      >;
      // The backend returns raw competency_units rows whose columns are
      // `unit_code`/`unit_title` and an integer `level`. The component contract
      // (CompetencyUnit) uses `code`/`title` and a string `level`. Normalize
      // once here so the table cells, search filter and edit-prefill all match.
      return rows.map((row) => ({
        ...row,
        code: row.unit_code ?? row.code,
        title: row.unit_title ?? row.title,
        level: row.level != null ? String(row.level) : undefined,
      })) as CompetencyUnit[];
    },
  });
}

export function useCompetencyUnit(id: string) {
  return useQuery({
    queryKey: ["competency-unit", id],
    queryFn: async () => { const { data } = await backendApi.get(`/tvet/competency-units/${id}`); return (data?.data ?? data ?? null); },
    enabled: !!id,
  });
}

export function useCreateCompetencyUnit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (unit: CreateCompetencyUnitPayload) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_units");
      const { data } = await backendApi.post("/tvet/competency-units", unit);
      const result = data?.data ?? data;
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_unit.created", entityType: "competency_unit", entityId: result?.id, details: { code: unit.unit_code, title: unit.unit_title } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["competency-units"] }); toast({ title: "Competency unit created successfully" }); },
    onError: () => { toast({ title: "Failed to create competency unit", variant: "destructive" }); },
  });
}

export function useUpdateCompetencyUnit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<CreateCompetencyUnitPayload> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "competency_units", id);
      const { data } = await backendApi.patch(`/tvet/competency-units/${id}`, payload);
      const result = data?.data ?? data;
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_unit.updated", entityType: "competency_unit", entityId: id, details: { updates: Object.keys(payload) } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["competency-units"] }); toast({ title: "Competency unit updated successfully" }); },
    onError: () => { toast({ title: "Failed to update competency unit", variant: "destructive" }); },
  });
}

export function useDeleteCompetencyUnit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "competency_units", id);
      await backendApi.delete(`/tvet/competency-units/${id}`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_unit.deleted", entityType: "competency_unit", entityId: id });
      return id;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["competency-units"] }); toast({ title: "Competency unit deleted successfully" }); },
    onError: () => { toast({ title: "Failed to delete competency unit", variant: "destructive" }); },
  });
}

export function useCompetencyAssessments(filters?: { studentId?: string; unitId?: string; assessorId?: string; result?: string; fromDate?: string; toDate?: string }) {
  return useQuery({
    queryKey: ["competency-assessments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.unitId) params.append("unitId", filters.unitId);
      if (filters?.assessorId) params.append("assessorId", filters.assessorId);
      if (filters?.result) params.append("result", filters.result);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      const { data } = await backendApi.get(`/tvet/assessments?${params}`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as CompetencyAssessment[];
    },
  });
}

export function useCreateCompetencyAssessment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assessment: Partial<CompetencyAssessment>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_assessments");
      const { data } = await backendApi.post("/tvet/assessments", assessment);
      const result = data?.data ?? data;
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_assessment.created", entityType: "competency_assessment", entityId: result?.id, details: { studentId: assessment.student_id, unitId: assessment.unit_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["competency-assessments"] }); toast({ title: "Assessment recorded successfully" }); },
    onError: () => { toast({ title: "Failed to record assessment", variant: "destructive" }); },
  });
}

export function useUpdateCompetencyAssessment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CompetencyAssessment> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "competency_assessments", id);
      const response = await backendApi.patch(`/tvet/assessments/${id}`, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_assessment.updated", entityType: "competency_assessment", entityId: id, details: { updates: Object.keys(data) } });
      return (response.data?.data ?? response.data);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["competency-assessments"] }); toast({ title: "Assessment updated successfully" }); },
    onError: () => { toast({ title: "Failed to update assessment", variant: "destructive" }); },
  });
}
