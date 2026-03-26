/**
 * Fee Reminders Hooks
 *
 * Provides CRUD operations for automated fee reminder rules, templates, and logs.
 * Part of Phase 2.4 Communication Enhancements.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type {
  FeeReminderRule,
  FeeReminderLog,
  MessageTemplate,
  MessageTemplateCategory,
} from "@/lib/api/financial";

export interface CreateRuleInput {
  name: string;
  description?: string;
  trigger_type: "days_before_due" | "days_after_due" | "on_due_date";
  trigger_days: number;
  channel: string[];
  template_id?: string;
  min_amount_due?: number;
  fee_category_ids?: string[];
  is_active?: boolean;
}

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

// ============================================
// Fee Reminder Rules Hooks
// ============================================

export function useFeeReminderRules() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-reminder-rules", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return financialApi.fetchFeeReminderRules(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateRuleInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "fee_reminder_rules");

      const result = await financialApi.createFeeReminderRule(profile.tenant_id, {
        ...input,
        min_amount_due: input.min_amount_due || 0,
        is_active: input.is_active ?? true,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.created",
        entityType: "fee_reminder_rule",
        entityId: result?.id,
        details: { name: input.name, triggerType: input.trigger_type },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create rule: ${error.message}`);
    },
  });
}

export function useUpdateFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<financialApi.FeeReminderRule> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "fee_reminder_rules", id);

      const result = await financialApi.updateFeeReminderRule(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.updated",
        entityType: "fee_reminder_rule",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update rule: ${error.message}`);
    },
  });
}

export function useDeleteFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "fee_reminder_rules", ruleId);

      const result = await financialApi.deleteFeeReminderRule(ruleId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.deleted",
        entityType: "fee_reminder_rule",
        entityId: ruleId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete rule: ${error.message}`);
    },
  });
}

export function useToggleFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      is_active,
    }: {
      id: string;
      is_active: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "fee_reminder_rules", id);

      const result = await financialApi.toggleFeeReminderRule(id, is_active);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: is_active ? "fee_reminder_rule.activated" : "fee_reminder_rule.deactivated",
        entityType: "fee_reminder_rule",
        entityId: id,
        details: { is_active },
      });

      return result;
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success(is_active ? "Rule activated" : "Rule deactivated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to toggle rule: ${error.message}`);
    },
  });
}

// ============================================
// Fee Reminder Logs Hooks
// ============================================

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
      return financialApi.fetchFeeReminderLogs(profile.tenant_id, filters);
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

// ============================================
// Message Templates Hooks
// ============================================

export function useMessageTemplates(category?: financialApi.MessageTemplateCategory) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["message-templates", profile?.tenant_id, category],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return financialApi.fetchMessageTemplates(profile.tenant_id, category);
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

      const result = await financialApi.createMessageTemplate(profile.tenant_id, input);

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-templates"] });
      toast.success("Message template deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete template: ${error.message}`);
    },
  });
}

// ============================================
// Manual Reminder Trigger
// ============================================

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
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["fee-reminder-logs"] });
      toast.success(`Processed ${data?.processed || 0} fee reminders`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to process reminders: ${error.message}`);
    },
  });
}
