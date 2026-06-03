/**
 * React Query Hooks for TVET - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import * as tvetApi from '@/lib/api/tvet';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { CompetencyUnit, CompetencyAssessment, IndustryAttachment, AttachmentLogbook } from '@/lib/api/tvet';

// Queries
export function useCompetencyUnits(programId: string) { return useQuery({ queryKey: ['competency-units', programId], queryFn: () => tvetApi.fetchCompetencyUnits(programId), enabled: !!programId }); }
export function useStudentCompetencies(studentId: string, enrollmentId?: string) { return useQuery({ queryKey: ['student-competencies', studentId, enrollmentId], queryFn: () => tvetApi.fetchStudentCompetencies(studentId, enrollmentId), enabled: !!studentId }); }
export function useCompetencyCompletionSummary(studentId: string, programId: string) { return useQuery({ queryKey: ['competency-summary', studentId, programId], queryFn: () => tvetApi.getCompetencyCompletionSummary(studentId, programId), enabled: !!studentId && !!programId }); }
export function useStudentAttachments(studentId: string) { return useQuery({ queryKey: ['student-attachments', studentId], queryFn: () => tvetApi.fetchStudentAttachments(studentId), enabled: !!studentId }); }
export function useAttachmentLogbook(attachmentId: string) { return useQuery({ queryKey: ['attachment-logbook', attachmentId], queryFn: () => tvetApi.fetchAttachmentLogbook(attachmentId), enabled: !!attachmentId }); }

// Mutations
export function useCreateCompetencyUnit() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (unit: Parameters<typeof tvetApi.createCompetencyUnit>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_units");
      const result = await tvetApi.createCompetencyUnit(unit);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency_unit.created", entityType: "competency_unit", entityId: result?.id, details: { unitCode: unit.unit_code } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['competency-units'] }); toast.success('Competency unit created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create unit'); },
  });
}

export function useAssessCompetency() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: Parameters<typeof tvetApi.assessCompetency>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "competency_assessments");
      const result = await tvetApi.assessCompetency(input, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "competency.assessed", entityType: "competency_assessment", entityId: result?.id, details: { studentId: input.student_id, unitId: input.competency_unit_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['student-competencies'] }); queryClient.invalidateQueries({ queryKey: ['competency-summary'] }); toast.success('Competency assessed'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to assess'); },
  });
}

export function useCreateIndustryAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (attachment: Parameters<typeof tvetApi.createIndustryAttachment>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "industry_attachments");
      const result = await tvetApi.createIndustryAttachment(attachment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.created", entityType: "industry_attachment", entityId: result?.id, details: { studentId: attachment.student_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['student-attachments'] }); toast.success('Attachment created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create attachment'); },
  });
}

export function useApproveAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (attachmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", attachmentId);
      const result = await tvetApi.approveIndustryAttachment(attachmentId, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.approved", entityType: "industry_attachment", entityId: attachmentId, details: { approved: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['student-attachments'] }); toast.success('Attachment approved'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to approve'); },
  });
}

export function useUpdateAttachmentStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'pending' | 'approved' | 'ongoing' | 'completed' | 'cancelled' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const result = await tvetApi.updateAttachmentStatus(id, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.status_updated", entityType: "industry_attachment", entityId: id, details: { status } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['student-attachments'] }); toast.success('Status updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useGradeAttachment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, scores }: { id: string; scores: { industry_supervisor_score: number; institution_assessor_score: number } }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const result = await tvetApi.gradeIndustryAttachment(id, scores);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.graded", entityType: "industry_attachment", entityId: id, details: { industryScore: scores.industry_supervisor_score, institutionScore: scores.institution_assessor_score } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['student-attachments'] }); toast.success('Attachment graded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to grade'); },
  });
}

export function useCreateLogbookEntry() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (entry: Parameters<typeof tvetApi.createLogbookEntry>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "attachment_logbook");
      const result = await tvetApi.createLogbookEntry(entry);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "logbook_entry.created", entityType: "attachment_logbook", entityId: result?.id, details: { attachmentId: entry.attachment_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['attachment-logbook'] }); toast.success('Logbook entry added'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to add entry'); },
  });
}
