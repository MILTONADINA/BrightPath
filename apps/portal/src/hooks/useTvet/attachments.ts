/**
 * TVET - industry attachments and logbook
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { IndustryAttachment, LogbookEntry, StudentCompetencyProgress, TvetStats } from './types';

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
      // backendApi unwraps the {success,data} envelope; tolerate both the
      // unwrapped array and a legacy wrapped {data} shape.
      return (Array.isArray(data) ? data : (data?.data ?? [])) as IndustryAttachment[];
    },
  });
}

export function useIndustryAttachment(id: string) {
  return useQuery({ queryKey: ["industry-attachment", id], queryFn: async () => { const { data } = await backendApi.get(`/tvet/attachments/${id}`); return (data?.data ?? data ?? null) as IndustryAttachment; }, enabled: !!id });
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
      const result = data?.data ?? data;
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.created", entityType: "industry_attachment", entityId: result?.id, details: { studentId: attachment.student_id, companyName: attachment.company_name } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment created successfully" }); },
    onError: () => { toast({ title: "Failed to create attachment", variant: "destructive" }); },
  });
}

export function useApproveAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, baseVersion, reason }: { id: string; baseVersion: number; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "industry_attachments", id);
      const { data } = await backendApi.post(`/tvet/attachments/${id}/approve`, {
        intent_id: crypto.randomUUID(),
        base_version: baseVersion,
        reason,
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.approved", entityType: "industry_attachment", entityId: id, details: { approved: true } });
      return (data?.data ?? data);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment approved" }); },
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
      const { data } = await backendApi.post(`/tvet/attachments/${id}/start`, { intent_id: crypto.randomUUID() });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "industry_attachment.started", entityType: "industry_attachment", entityId: id, details: { started: true } });
      return (data?.data ?? data);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment started" }); },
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
      return (data?.data ?? data);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["industry-attachments"] }); toast({ title: "Attachment completed" }); },
    onError: () => { toast({ title: "Failed to complete attachment", variant: "destructive" }); },
  });
}

export function useLogbookEntries(attachmentId: string) {
  return useQuery({ queryKey: ["logbook-entries", attachmentId], queryFn: async () => { const { data } = await backendApi.get(`/tvet/attachments/${attachmentId}/logbook`); return (Array.isArray(data) ? data : (data?.data ?? [])) as LogbookEntry[]; }, enabled: !!attachmentId });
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
      const result = data?.data ?? data;
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "logbook_entry.created", entityType: "logbook_entry", entityId: result?.id, details: { attachmentId } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["logbook-entries"] }); toast({ title: "Logbook entry added" }); },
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
      return (data?.data ?? data);
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["logbook-entries"] }); toast({ title: "Logbook entry approved" }); },
    onError: () => { toast({ title: "Failed to approve entry", variant: "destructive" }); },
  });
}

export function useStudentCompetencyProgress(studentId: string, programId?: string) {
  return useQuery({
    queryKey: ["student-competency-progress", studentId, programId],
    queryFn: async () => { const params = new URLSearchParams(); if (programId) params.append("programId", programId); const { data } = await backendApi.get(`/tvet/students/${studentId}/progress?${params}`); return (data?.data ?? data ?? null) as StudentCompetencyProgress; },
    enabled: !!studentId,
  });
}

export function useTvetStats() {
  return useQuery({ queryKey: ["tvet-stats"], queryFn: async () => { const { data } = await backendApi.get("/tvet/stats"); return (data?.data ?? data ?? null) as TvetStats; } });
}
