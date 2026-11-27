/**
 * Assignment Reminders Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as assignmentsApi from "@/lib/api/assignments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { AssignmentReminderRule, ReminderRuleCreate, AssignmentReminderType } from "@/lib/api/assignments";

export function useAssignmentReminders(assignmentId: string) {
  return useQuery({
    queryKey: ["assignment-reminders", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return [];
      return assignmentsApi.fetchAssignmentReminders(assignmentId);
    },
    enabled: !!assignmentId,
  });
}

export function useCreateReminders() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ assignmentId, rules }: { assignmentId: string; rules: assignmentsApi.ReminderRuleCreate[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assignment_reminders");

      const result = await assignmentsApi.createAssignmentReminders(assignmentId, rules);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment_reminders.created", entityType: "assignment_reminder",
        details: { assignmentId, count: rules.length },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["assignment-reminders", variables.assignmentId] });
      toast.success("Reminder rules created");
    },
    onError: (error) => { toast.error("Failed to create reminders: " + error.message); },
  });
}

export function useUpdateReminder() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, assignmentId: _assignmentId, ...data }: {
      id: string; assignmentId: string; is_enabled?: boolean;
      message_template?: string; reminder_type?: assignmentsApi.AssignmentReminderType; days_offset?: number;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignment_reminders", id);

      const result = await assignmentsApi.updateAssignmentReminder(id, data);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment_reminder.updated", entityType: "assignment_reminder", entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["assignment-reminders", variables.assignmentId] });
      toast.success("Reminder updated");
    },
    onError: (error) => { toast.error("Failed to update reminder: " + error.message); },
  });
}

export function useDeleteReminder() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, assignmentId: _assignmentId }: { id: string; assignmentId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "assignment_reminders", id);

      const result = await assignmentsApi.deleteAssignmentReminder(id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment_reminder.deleted", entityType: "assignment_reminder", entityId: id,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["assignment-reminders", variables.assignmentId] });
      toast.success("Reminder deleted");
    },
    onError: (error) => { toast.error("Failed to delete reminder: " + error.message); },
  });
}

export function useCreateDefaultReminders() {
  const createReminders = useCreateReminders();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const defaultRules: assignmentsApi.ReminderRuleCreate[] = [
        { reminder_type: "before_due", days_offset: 1, message_template: "Reminder: Your assignment is due tomorrow!", is_enabled: true },
        { reminder_type: "before_due", days_offset: 3, message_template: "Reminder: Your assignment is due in 3 days.", is_enabled: true },
        { reminder_type: "not_started", days_offset: 0, message_template: "You haven't started your assignment yet. Don't forget to submit!", is_enabled: false },
      ];
      return createReminders.mutateAsync({ assignmentId, rules: defaultRules });
    },
  });
}

// Reminder type helpers
export const REMINDER_TYPE_LABELS: Record<assignmentsApi.AssignmentReminderType, string> = {
  before_due: "Before Due Date", after_due: "After Due Date",
  not_started: "Not Started", in_progress: "In Progress (Draft)",
  custom: "Custom",
};

export const REMINDER_TYPE_DESCRIPTIONS: Record<assignmentsApi.AssignmentReminderType, string> = {
  before_due: "Send reminder X days before the due date",
  after_due: "Send reminder X days after the due date (for late submissions)",
  not_started: "Send reminder if student hasn't started the assignment",
  in_progress: "Send reminder if student has a draft but hasn't submitted",
  custom: "Send reminder on a custom schedule",
};
