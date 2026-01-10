import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import {
  fetchTVETPrincipalStats,
  fetchTrades,
  fetchPartners,
  fetchTVETLiaisonStats,
  fetchPlacements,
  fetchTVETHODStats,
  fetchCompetencyUnitsWithAssignments,
  fetchTVETWorkshopStats,
  fetchEquipment,
  fetchInstructorUnits,
  fetchPendingAssessmentsCount,
  fetchInstructorWorkload,
  fetchCompetencyPassRates,
  assignInstructorToUnit,
  fetchPendingLogbooksCount,
  fetchInstructorTraineeCount,
  type TVETPrincipalStats,
  type TVETLiaisonStats,
  type TVETHODStats,
  type TVETWorkshopStats,
  type Trade,
  type Partner,
  type Placement,
  type Equipment,
} from '@/lib/api/tvet';

// Types
interface CompetencyUnit { id: string; code: string; title: string; description?: string; level?: string; program_id?: string; credit_value?: number; theory_hours?: number; practical_hours?: number; programs?: { name: string }; tenant_id: string; }
interface CompetencyAssessment { id: string; student_id: string; competency_unit_id: string; assessment_date: string; theory_result: 'competent' | 'not_yet_competent' | 'pending'; practical_result: 'competent' | 'not_yet_competent' | 'pending'; overall_result: 'competent' | 'not_yet_competent'; remarks?: string; assessor_id?: string; competency_units?: CompetencyUnit; students?: { first_name: string; last_name: string }; }
interface IndustryAttachment { id: string; student_id: string; company_name: string; company_address?: string; supervisor_name?: string; supervisor_phone?: string; supervisor_email?: string; start_date: string; end_date: string; status: string; logbook_url?: string; evaluation_score?: number; institution_supervisor_id?: string; students?: { first_name: string; last_name: string }; attachment_logbooks?: LogbookEntry[]; }
interface LogbookEntry { id: string; attachment_id: string; entry_date: string; activities_description: string; skills_learned?: string; hours_worked?: number; supervisor_approved: boolean; supervisor_approved_at?: string; week_number?: number; }
interface StudentCompetencyProgress { progress: { unit: CompetencyUnit; status: string; latestAssessment?: CompetencyAssessment; attemptCount: number }[]; summary: { totalUnits: number; competentUnits: number; progressPercentage: number; notYetCompetent: number; notAssessed: number }; }
interface TvetStats { totalCompetencyUnits: number; totalAssessments: number; competentAssessments: number; competencyRate: number; activeAttachments: number; pendingAttachmentApprovals: number; }

// ========== COMPETENCY UNITS ==========
export function useCompetencyUnits(filters?: { programId?: string; level?: string; search?: string }) {
  return useQuery({
    queryKey: ["competency-units", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.programId) params.append("programId", filters.programId);
      if (filters?.level) params.append("level", filters.level);
      if (filters?.search) params.append("search", filters.search);
      const { data } = await backendApi.get(`/tvet/competency-units?${params}`);
      return data.data as CompetencyUnit[];
    },
  });
}

export function useCompetencyUnit(id: string) {
  return useQuery({
    queryKey: ["competency-unit", id],
    queryFn: async () => { const { data } = await backendApi.get(`/tvet/competency-units/${id}`); return data.data; },
    enabled: !!id,
  });
}

export function useCreateCompetencyUnit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (unit: Partial<CompetencyUnit>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_units");
      const { data } = await backendApi.post("/tvet/competency-units", unit);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_unit.created", entityType: "competency_unit", entityId: data.data?.id, details: { code: unit.code, title: unit.title } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["competency-units"] }); toast({ title: "Competency unit created successfully" }); },
    onError: () => { toast({ title: "Failed to create competency unit", variant: "destructive" }); },
  });
}

// ========== COMPETENCY ASSESSMENTS ==========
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
      return data.data as CompetencyAssessment[];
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
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_assessment.created", entityType: "competency_assessment", entityId: data.data?.id, details: { studentId: assessment.student_id, unitId: assessment.competency_unit_id } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["competency-assessments"] }); toast({ title: "Assessment recorded successfully" }); },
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
      return response.data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["competency-assessments"] }); toast({ title: "Assessment updated successfully" }); },
    onError: () => { toast({ title: "Failed to update assessment", variant: "destructive" }); },
  });
}

// ========== INDUSTRY ATTACHMENTS ==========
export function useIndustryAttachments(filters?: { studentId?: string; status?: string; supervisorId?: string; upcoming?: boolean; ongoing?: boolean }) {
  return useQuery({
    queryKey: ["industry-attachments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.supervisorId) params.append("supervisorId", filters.supervisorId);
      if (filters?.upcoming) params.append("upcoming", "true");
      if (filters?.ongoing) params.append("ongoing", "true");
      const { data } = await backendApi.get(`/tvet/attachments?${params}`);
      return data.data as IndustryAttachment[];
    },
  });
}

export function useIndustryAttachment(id: string) {
  return useQuery({ queryKey: ["industry-attachment", id], queryFn: async () => { const { data } = await backendApi.get(`/tvet/attachments/${id}`); return data.data as IndustryAttachment; }, enabled: !!id });
}

export function useCreateIndustryAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (attachment: Partial<IndustryAttachment>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "industry_attachments");
      const { data } = await backendApi.post("/tvet/attachments", attachment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.created", entityType: "industry_attachment", entityId: data.data?.id, details: { studentId: attachment.student_id, companyName: attachment.company_name } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment created successfully" }); },
    onError: () => { toast({ title: "Failed to create attachment", variant: "destructive" }); },
  });
}

export function useApproveAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const { data } = await backendApi.post(`/tvet/attachments/${id}/approve`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.approved", entityType: "industry_attachment", entityId: id, details: { approved: true } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment approved" }); },
    onError: () => { toast({ title: "Failed to approve attachment", variant: "destructive" }); },
  });
}

export function useStartAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const { data } = await backendApi.post(`/tvet/attachments/${id}/start`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.started", entityType: "industry_attachment", entityId: id, details: { started: true } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment started" }); },
    onError: () => { toast({ title: "Failed to start attachment", variant: "destructive" }); },
  });
}

export function useCompleteAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, evaluationScore }: { id: string; evaluationScore: number }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const { data } = await backendApi.post(`/tvet/attachments/${id}/complete`, { evaluationScore });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.completed", entityType: "industry_attachment", entityId: id, details: { evaluationScore } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment completed" }); },
    onError: () => { toast({ title: "Failed to complete attachment", variant: "destructive" }); },
  });
}

// ========== LOGBOOK ==========
export function useLogbookEntries(attachmentId: string) {
  return useQuery({ queryKey: ["logbook-entries", attachmentId], queryFn: async () => { const { data } = await backendApi.get(`/tvet/attachments/${attachmentId}/logbook`); return data.data as LogbookEntry[]; }, enabled: !!attachmentId });
}

export function useAddLogbookEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ attachmentId, ...entry }: Partial<LogbookEntry> & { attachmentId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "logbook_entries");
      const { data } = await backendApi.post(`/tvet/attachments/${attachmentId}/logbook`, entry);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "logbook_entry.created", entityType: "logbook_entry", entityId: data.data?.id, details: { attachmentId } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["logbook-entries"] }); toast({ title: "Logbook entry added" }); },
    onError: () => { toast({ title: "Failed to add logbook entry", variant: "destructive" }); },
  });
}

export function useApproveLogbookEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "logbook_entries", id);
      const { data } = await backendApi.post(`/tvet/logbook/${id}/approve`);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "logbook_entry.approved", entityType: "logbook_entry", entityId: id, details: { approved: true } });
      return data.data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["logbook-entries"] }); toast({ title: "Logbook entry approved" }); },
    onError: () => { toast({ title: "Failed to approve entry", variant: "destructive" }); },
  });
}

// ========== STUDENT PROGRESS & STATS ==========
export function useStudentCompetencyProgress(studentId: string, programId?: string) {
  return useQuery({
    queryKey: ["student-competency-progress", studentId, programId],
    queryFn: async () => { const params = new URLSearchParams(); if (programId) params.append("programId", programId); const { data } = await backendApi.get(`/tvet/students/${studentId}/progress?${params}`); return data.data as StudentCompetencyProgress; },
    enabled: !!studentId,
  });
}

export function useTvetStats() {
  return useQuery({ queryKey: ["tvet-stats"], queryFn: async () => { const { data } = await backendApi.get("/tvet/stats"); return data.data as TvetStats; } });
}

// ============================================================================
// TVET DASHBOARD HOOKS (Direct Supabase for dashboard pages)
// ============================================================================

// Re-export types for direct use in components
export type { TVETPrincipalStats, TVETLiaisonStats, TVETHODStats, TVETWorkshopStats, Trade, Partner, Placement, Equipment };

// Principal Dashboard
export function useTVETPrincipalStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-principal-stats', tenantId],
    queryFn: () => fetchTVETPrincipalStats(),
    enabled: !!tenantId,
  });
}

export function useTVETTrades(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-trades', tenantId],
    queryFn: () => fetchTrades(),
    enabled: !!tenantId,
  });
}

export function useTVETPartners(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-partners', tenantId],
    queryFn: () => fetchPartners(),
    enabled: !!tenantId,
  });
}

// Liaison Dashboard
export function useTVETLiaisonStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['liaison-stats', tenantId],
    queryFn: () => fetchTVETLiaisonStats(),
    enabled: !!tenantId,
  });
}

export function useTVETPlacements(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['liaison-placements', tenantId],
    queryFn: () => fetchPlacements(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard
export function useTVETHODStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['hod-tvet-stats', tenantId],
    queryFn: () => fetchTVETHODStats(),
    enabled: !!tenantId,
  });
}

export function useTVETCompetencyUnits(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['hod-competency-units', tenantId],
    queryFn: () => fetchCompetencyUnitsWithAssignments(),
    enabled: !!tenantId,
  });
}

// Workshop Dashboard
export function useTVETWorkshopStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['workshop-stats', tenantId],
    queryFn: () => fetchTVETWorkshopStats(),
    enabled: !!tenantId,
  });
}

export function useTVETEquipment(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['workshop-equipment', tenantId],
    queryFn: () => fetchEquipment(),
    enabled: !!tenantId,
  });
}

// Instructor Dashboard
export function useTVETInstructorUnits(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-units', tenantId, userId],
    queryFn: () => fetchInstructorUnits(),
    enabled: !!tenantId && !!userId,
  });
}

export function useTVETPendingAssessments(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-pending-assessments', tenantId, userId],
    queryFn: () => fetchPendingAssessmentsCount(),
    enabled: !!tenantId && !!userId,
  });
}

// HOD Dashboard - Instructor Workload
export function useTVETInstructorWorkload(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-workload', tenantId],
    queryFn: () => fetchInstructorWorkload(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard - Competency Pass Rates
export function useTVETCompetencyPassRates(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['competency-pass-rates', tenantId],
    queryFn: () => fetchCompetencyPassRates(),
    enabled: !!tenantId,
  });
}

// HOD Dashboard - Assign Instructor Mutation
export function useTVETAssignInstructor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ unitId, instructorId }: { unitId: string; instructorId: string }) => {
      if (!profile?.tenant_id) throw new Error('Not authenticated');
      await assignInstructorToUnit(profile.tenant_id, unitId, instructorId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tvet-competency-units'] });
      queryClient.invalidateQueries({ queryKey: ['instructor-workload'] });
      toast({
        title: 'Instructor Assigned',
        description: 'The instructor has been assigned to the unit.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: `Failed to assign instructor: ${error.message}`,
        variant: 'destructive',
      });
    },
  });
}

export function useAttachmentStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tvet-attachment-stats', tenantId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/tvet/attachments/stats?tenantId=${tenantId}`);
      return data.data as { pending: number; active: number; completed: number };
    },
    enabled: !!tenantId,
  });
}

// ========== INSTRUCTOR DASHBOARD HOOKS ==========
export function useInstructorPendingLogbooks(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-pending-logbooks', tenantId],
    queryFn: () => fetchPendingLogbooksCount(),
    enabled: !!tenantId,
  });
}

export function useInstructorTraineeCount(tenantId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-trainees', tenantId, userId],
    queryFn: () => fetchInstructorTraineeCount(),
    enabled: !!tenantId && !!userId,
  });
}

// ============================================================================
// WORKSHOP EQUIPMENT MUTATION HOOKS
// ============================================================================

import { updateEquipmentStatus, logEquipmentMaintenance } from '@/lib/api/tvet';

export function useUpdateEquipmentStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ equipmentId, status }: { equipmentId: string; status: Equipment['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'workshop_equipment', equipmentId);
      await updateEquipmentStatus(equipmentId, status);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'equipment.status_updated',
        entityType: 'workshop_equipment',
        entityId: equipmentId,
        details: { status }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workshop-equipment'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-stats'] });
      toast({ title: 'Status Updated', description: 'Equipment status has been updated.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: `Failed to update status: ${error.message}`, variant: 'destructive' });
    },
  });
}

export function useLogEquipmentMaintenance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ equipmentId, notes }: { equipmentId: string; notes: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'workshop_equipment', equipmentId);
      await logEquipmentMaintenance(equipmentId, notes);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'equipment.maintenance_logged',
        entityType: 'workshop_equipment',
        entityId: equipmentId,
        details: { notes }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workshop-equipment'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-due'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-stats'] });
      toast({ title: 'Maintenance Logged', description: 'Equipment maintenance has been recorded.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: `Failed to log maintenance: ${error.message}`, variant: 'destructive' });
    },
  });
}

