/**
 * Fee Reminders - logs, stats, message templates, manual trigger
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export interface CreateTemplateInput {
  name: string;
  category: financialApi.MessageTemplateCategory;
  subject?: string;
  body: string;
  body_html?: string;
  variables?: string[];
  channel?: string[];
  language?: string;
  is_default?: boolean;
}

export function useFeeReminderLogs(filters?: {
  ruleId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-reminder-logs", profile?.tenant_id, filters],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      // fetchFeeReminderLogs(ruleId?, limit?) derives tenant from the JWT — passing
      // tenant_id leading misrouted ruleId/limit, so map the filters explicitly.
      return financialApi.fetchFeeReminderLogs(filters?.ruleId, filters?.limit);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useFeeReminderStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-reminder-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return financialApi.fetchFeeReminderStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useMessageTemplates(category?: financialApi.MessageTemplateCategory) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["message-templates", profile?.tenant_id, category],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      // fetchMessageTemplates(type?) derives tenant from the JWT — passing tenant_id
      // leading pushed the category into a dropped slot.
      return financialApi.fetchMessageTemplates(category);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateMessageTemplate() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateTemplateInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "message_templates");

      // createMessageTemplate(template) derives tenant from the JWT — passing
      // tenant_id leading sent the UUID as the body and dropped the real template.
      // The backend template `type` is the channel (the hook calls it `category`).
      const result = await financialApi.createMessageTemplate({
        name: input.name,
        type: input.category,
        subject: input.subject,
        body: input.body,
        variables: input.variables ?? [],
        is_default: input.is_default ?? false,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "message_template.created",
        entityType: "message_template",
        entityId: result?.id,
        details: { name: input.name, category: input.category },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["message-templates"] });
      toast.success("Message template created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create template: ${error.message}`);
    },
  });
}

export function useUpdateMessageTemplate() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<financialApi.MessageTemplate> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "message_templates", id);

      const result = await financialApi.updateMessageTemplate(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "message_template.updated",
        entityType: "message_template",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["message-templates"] });
      toast.success("Message template updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update template: ${error.message}`);
    },
  });
}

export function useDeleteMessageTemplate() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "message_templates", templateId);

      const result = await financialApi.deleteMessageTemplate(templateId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "message_template.deleted",
        entityType: "message_template",
        entityId: templateId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["message-templates"] });
      toast.success("Message template deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete template: ${error.message}`);
    },
  });
}

export function useTriggerFeeReminders() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "notifications");

      const result = await financialApi.triggerFeeReminders();

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminders.triggered_manually",
        entityType: "fee_reminder",
        details: { processed: result?.processed },
      });

      return result;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["fee-reminder-logs"] });
      toast.success(`Processed ${data?.processed || 0} fee reminders`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to process reminders: ${error.message}`);
    },
  });
}
