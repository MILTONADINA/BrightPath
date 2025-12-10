/**
 * Fee Reminders Hooks
 *
 * Provides CRUD operations for automated fee reminder rules, templates, and logs.
 * Part of Phase 2.4 Communication Enhancements.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export interface FeeReminderRule {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  trigger_type: "days_before_due" | "days_after_due" | "on_due_date";
  trigger_days: number;
  channel: string[];
  template_id?: string;
  min_amount_due: number;
  fee_category_ids?: string[];
  is_active: boolean;
  last_run_at?: string;
  created_at: string;
  updated_at: string;
}

export interface FeeReminderLog {
  id: string;
  tenant_id: string;
  rule_id: string;
  invoice_id?: string;
  student_id?: string;
  recipient_user_id?: string;
  channel: string;
  recipient_contact?: string;
  message_content?: string;
  status: "pending" | "sent" | "delivered" | "failed" | "read";
  external_message_id?: string;
  error_message?: string;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  created_at: string;
}

export interface MessageTemplate {
  id: string;
  tenant_id: string;
  name: string;
  category:
    | "fee_reminder"
    | "attendance"
    | "grade_release"
    | "general"
    | "emergency";
  subject?: string;
  body: string;
  body_html?: string;
  variables: string[];
  channel: string[];
  language: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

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
  category: MessageTemplate["category"];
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

/**
 * Fetch all fee reminder rules for the current tenant
 */
export function useFeeReminderRules() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-reminder-rules", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("fee_reminder_rules")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as FeeReminderRule[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Create a new fee reminder rule
 */
export function useCreateFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateRuleInput) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("fee_reminder_rules")
        .insert({
          ...input,
          tenant_id: profile.tenant_id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as FeeReminderRule;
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

/**
 * Update an existing fee reminder rule
 */
export function useUpdateFeeReminderRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<FeeReminderRule> & { id: string }) => {
      const { data, error } = await supabase
        .from("fee_reminder_rules")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as FeeReminderRule;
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

/**
 * Delete a fee reminder rule
 */
export function useDeleteFeeReminderRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleId: string) => {
      const { error } = await supabase
        .from("fee_reminder_rules")
        .delete()
        .eq("id", ruleId);

      if (error) throw error;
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

/**
 * Toggle a fee reminder rule's active status
 */
export function useToggleFeeReminderRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      is_active,
    }: {
      id: string;
      is_active: boolean;
    }) => {
      const { error } = await supabase
        .from("fee_reminder_rules")
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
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

/**
 * Fetch fee reminder logs with optional filters
 */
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

      let query = supabase
        .from("fee_reminder_logs")
        .select(
          `
          *,
          rule:fee_reminder_rules(name),
          student:students(first_name, last_name),
          invoice:invoices(invoice_number, total_amount, due_date)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (filters?.ruleId) {
        query = query.eq("rule_id", filters.ruleId);
      }
      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.startDate) {
        query = query.gte("created_at", filters.startDate);
      }
      if (filters?.endDate) {
        query = query.lte("created_at", filters.endDate);
      }
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get reminder statistics
 */
export function useFeeReminderStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-reminder-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Get counts by status for the current month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from("fee_reminder_logs")
        .select("status")
        .eq("tenant_id", profile.tenant_id)
        .gte("created_at", startOfMonth.toISOString());

      if (error) throw error;

      const stats = {
        total: data.length,
        pending: data.filter((l) => l.status === "pending").length,
        sent: data.filter((l) => l.status === "sent").length,
        delivered: data.filter((l) => l.status === "delivered").length,
        failed: data.filter((l) => l.status === "failed").length,
        read: data.filter((l) => l.status === "read").length,
      };

      return stats;
    },
    enabled: !!profile?.tenant_id,
  });
}

// ============================================
// Message Templates Hooks
// ============================================

/**
 * Fetch message templates
 */
export function useMessageTemplates(category?: MessageTemplate["category"]) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["message-templates", profile?.tenant_id, category],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      let query = supabase
        .from("message_templates")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("name");

      if (category) {
        query = query.eq("category", category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as MessageTemplate[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Create a new message template
 */
export function useCreateMessageTemplate() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateTemplateInput) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const { data, error } = await supabase
        .from("message_templates")
        .insert({
          ...input,
          tenant_id: profile.tenant_id,
          variables: input.variables || [],
          channel: input.channel || ["email"],
          language: input.language || "en",
        })
        .select()
        .single();

      if (error) throw error;
      return data as MessageTemplate;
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

/**
 * Update a message template
 */
export function useUpdateMessageTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<MessageTemplate> & { id: string }) => {
      const { data, error } = await supabase
        .from("message_templates")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as MessageTemplate;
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

/**
 * Delete a message template
 */
export function useDeleteMessageTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateId: string) => {
      const { error } = await supabase
        .from("message_templates")
        .delete()
        .eq("id", templateId);

      if (error) throw error;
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

/**
 * Manually trigger fee reminders processing
 */
export function useTriggerFeeReminders() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "process-fee-reminders"
      );
      if (error) throw error;
      return data;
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
