import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function usePaymentReminders() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const sendReminder = useMutation({
    mutationFn: async ({ invoiceId, method }: { invoiceId: string; method: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      const result = await financialApi.sendPaymentReminder(invoiceId, method);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_reminder.sent",
        entityType: "invoice",
        entityId: invoiceId,
        details: { method },
      });

      return result;
    },
    onSuccess: async () => {
      toast.success("Payment reminder sent successfully");
      await queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to send reminder: ${error.message}`);
    },
  });

  const scheduleReminder = useMutation({
    mutationFn: async ({
      invoiceId,
      scheduledDate,
      method,
      reminderType = "before_due",
      daysOffset = 3,
    }: {
      invoiceId: string;
      scheduledDate: string;
      method: string;
      reminderType?: string;
      daysOffset?: number;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      // Get tenant_id from the invoice
      const tenantId = await financialApi.getInvoiceTenantId(invoiceId);
      const result = await financialApi.schedulePaymentReminder(
        tenantId,
        invoiceId,
        scheduledDate,
        method,
        reminderType,
        daysOffset
      );

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_reminder.scheduled",
        entityType: "payment_reminder",
        entityId: result?.id,
        details: { invoiceId, scheduledDate, method, reminderType },
      });

      return result;
    },
    onSuccess: async () => {
      toast.success("Reminder scheduled successfully");
      await queryClient.invalidateQueries({ queryKey: ["reminder-schedule"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to schedule reminder: ${error.message}`);
    },
  });

  const cancelReminder = useMutation({
    mutationFn: async (reminderId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "notifications", reminderId);

      await financialApi.cancelPaymentReminder(reminderId);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_reminder.cancelled",
        entityType: "payment_reminder",
        entityId: reminderId,
        details: { cancelled: true },
      });

      return { success: true };
    },
    onSuccess: async () => {
      toast.success("Reminder cancelled");
      await queryClient.invalidateQueries({ queryKey: ["reminder-schedule"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel reminder: ${error.message}`);
    },
  });

  return {
    sendReminder,
    scheduleReminder,
    cancelReminder,
  };
}
