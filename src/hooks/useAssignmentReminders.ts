/**
 * Assignment Reminders Hook
 * Manages auto-reminder configuration for assignments
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type AssignmentReminderRule =
  Database["public"]["Tables"]["assignment_reminder_rules"]["Row"];
type AssignmentReminderType =
  Database["public"]["Enums"]["assignment_reminder_type"];

export interface ReminderRuleCreate {
  reminder_type: AssignmentReminderType;
  days_offset: number;
  send_to_students?: boolean;
  send_to_parents?: boolean;
  message_template?: string;
  is_enabled?: boolean;
}

// ==================== REMINDER QUERIES ====================

/**
 * Get all reminder rules for an assignment
 */
export function useAssignmentReminders(assignmentId: string) {
  return useQuery({
    queryKey: ["assignment-reminders", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return [];

      const { data, error } = await supabase
        .from("assignment_reminder_rules")
        .select("*")
        .eq("assignment_id", assignmentId)
        .order("reminder_type")
        .order("days_offset");

      if (error) throw error;
      return data as AssignmentReminderRule[];
    },
    enabled: !!assignmentId,
  });
}

// ==================== REMINDER MUTATIONS ====================

/**
 * Create reminder rules for an assignment
 */
export function useCreateReminders() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      rules,
    }: {
      assignmentId: string;
      rules: ReminderRuleCreate[];
    }) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("assignment_reminder_rules")
        .insert(
          rules.map((rule) => ({
            assignment_id: assignmentId,
            tenant_id: profile.tenant_id,
            reminder_type: rule.reminder_type,
            days_offset: rule.days_offset,
            send_to_students: rule.send_to_students ?? true,
            send_to_parents: rule.send_to_parents ?? false,
            message_template: rule.message_template,
            is_enabled: rule.is_enabled ?? true,
          }))
        )
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["assignment-reminders", variables.assignmentId],
      });
      toast.success("Reminder rules created");
    },
    onError: (error) => {
      toast.error("Failed to create reminders: " + error.message);
    },
  });
}

/**
 * Update a reminder rule
 */
export function useUpdateReminder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      assignmentId: string;
      is_enabled?: boolean;
      send_to_students?: boolean;
      send_to_parents?: boolean;
      message_template?: string;
    }) => {
      const { data: rule, error } = await supabase
        .from("assignment_reminder_rules")
        .update({
          is_enabled: data.is_enabled,
          send_to_students: data.send_to_students,
          send_to_parents: data.send_to_parents,
          message_template: data.message_template,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return rule;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["assignment-reminders", variables.assignmentId],
      });
      toast.success("Reminder updated");
    },
    onError: (error) => {
      toast.error("Failed to update reminder: " + error.message);
    },
  });
}

/**
 * Delete a reminder rule
 */
export function useDeleteReminder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      assignmentId,
    }: {
      id: string;
      assignmentId: string;
    }) => {
      const { error } = await supabase
        .from("assignment_reminder_rules")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["assignment-reminders", variables.assignmentId],
      });
      toast.success("Reminder deleted");
    },
    onError: (error) => {
      toast.error("Failed to delete reminder: " + error.message);
    },
  });
}

/**
 * Create default reminder rules for a new assignment
 */
export function useCreateDefaultReminders() {
  const createReminders = useCreateReminders();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const defaultRules: ReminderRuleCreate[] = [
        {
          reminder_type: "before_due",
          days_offset: 1,
          send_to_students: true,
          send_to_parents: false,
          message_template: "Reminder: Your assignment is due tomorrow!",
        },
        {
          reminder_type: "before_due",
          days_offset: 3,
          send_to_students: true,
          send_to_parents: false,
          message_template: "Reminder: Your assignment is due in 3 days.",
        },
        {
          reminder_type: "not_started",
          days_offset: 0,
          send_to_students: true,
          send_to_parents: true,
          message_template:
            "You haven't started your assignment yet. Don't forget to submit!",
          is_enabled: false, // Disabled by default
        },
      ];

      return createReminders.mutateAsync({
        assignmentId,
        rules: defaultRules,
      });
    },
  });
}

// ==================== REMINDER TYPES HELPERS ====================

export const REMINDER_TYPE_LABELS: Record<AssignmentReminderType, string> = {
  before_due: "Before Due Date",
  after_due: "After Due Date",
  not_started: "Not Started",
  in_progress: "In Progress (Draft)",
};

export const REMINDER_TYPE_DESCRIPTIONS: Record<
  AssignmentReminderType,
  string
> = {
  before_due: "Send reminder X days before the due date",
  after_due: "Send reminder X days after the due date (for late submissions)",
  not_started: "Send reminder if student hasn't started the assignment",
  in_progress: "Send reminder if student has a draft but hasn't submitted",
};
