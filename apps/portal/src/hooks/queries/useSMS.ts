/**
 * React Query Hooks for SMS Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import * as smsApi from '@/lib/api/sms';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { SMSMessage, SMSTemplate, SendSMSInput } from '@/lib/api/sms';

// Queries
export function useSMSMessages(filters?: { status?: smsApi.SMSMessage['status']; recipientType?: smsApi.SMSMessage['recipient_type']; limit?: number }) {
  return useQuery({ queryKey: ['sms-messages', filters], queryFn: () => smsApi.fetchSMSMessages(filters) });
}

export function useSMSTemplates(category?: string) {
  return useQuery({ queryKey: ['sms-templates', category], queryFn: () => smsApi.fetchSMSTemplates(category) });
}

export function useSMSStats() {
  return useQuery({ queryKey: ['sms-stats'], queryFn: smsApi.getSMSStats });
}

// Mutations
export function useSendSMS() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: smsApi.SendSMSInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "sms_messages");
      const result = await smsApi.sendSMS(input, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sms.sent", entityType: "sms_message", details: { recipientType: input.recipient_type } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['sms-messages'] }); toast.success('SMS sent'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to send SMS'); },
  });
}

export function useSendBulkSMS() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (messages: smsApi.SendSMSInput[]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "sms_messages");
      const result = await smsApi.sendBulkSMS(messages, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sms.bulk_sent", entityType: "sms_message", details: { count: messages.length } });
      return result;
    },
    onSuccess: async (data) => { await queryClient.invalidateQueries({ queryKey: ['sms-messages'] }); toast.success(`${data.length} SMS messages queued`); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to send bulk SMS'); },
  });
}

export function useCreateSMSTemplate() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (template: Omit<smsApi.SMSTemplate, 'id' | 'created_at' | 'updated_at'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "sms_templates");
      const result = await smsApi.createSMSTemplate(template);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sms_template.created", entityType: "sms_template", entityId: result?.id, details: { name: template.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['sms-templates'] }); toast.success('Template created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create template'); },
  });
}

export function useUpdateSMSTemplate() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<smsApi.SMSTemplate> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "sms_templates", id);
      const result = await smsApi.updateSMSTemplate(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sms_template.updated", entityType: "sms_template", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['sms-templates'] }); toast.success('Template updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update template'); },
  });
}

export function useDeleteSMSTemplate() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "sms_templates", id);
      const result = await smsApi.deleteSMSTemplate(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sms_template.deleted", entityType: "sms_template", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['sms-templates'] }); toast.success('Template deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete template'); },
  });
}
