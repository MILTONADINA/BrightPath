/**
 * Fee Reminders - rules CRUD
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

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

      // createFeeReminderRule(rule) derives tenant from the JWT — passing tenant_id
      // leading sent the UUID as the body and dropped the real rule payload.
      const result = await financialApi.createFeeReminderRule({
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
