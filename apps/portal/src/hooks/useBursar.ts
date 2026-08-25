/**
 * Bursar Hooks
 */
import { useQuery, useMutation } from '@tanstack/react-query';
import * as bursarApi from '@/lib/api/bursar';
import { backendApi } from '@/lib/api/backendApi';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';

export type { Invoice, Payment, BursarStats } from '@/lib/api/bursar';

export function useBursarStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['bursar-stats', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return bursarApi.fetchBursarStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRecentPayments(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['recent-payments', profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return bursarApi.fetchRecentPayments(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useOutstandingAccounts(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['outstanding-accounts', profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return bursarApi.fetchOutstandingAccounts(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSendPaymentReminder() {
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'payment_reminder');

      // Dispatch the reminder through the backend FIRST. The endpoint re-scopes
      // the invoice to the caller's JWT tenant (404 on miss) and records the
      // send in fee_reminder_logs. We only claim success / write the audit row
      // AFTER a real backend send — never on a no-op (R8-17). The endpoint uses
      // HTTP 200 for provider/recipient failures, so validate the body as well
      // as handling rejected requests before writing a "sent" audit event.
      const { data } = await backendApi.post<{
        success: boolean;
        status: 'sent' | 'queued' | 'failed';
        message?: string;
      }>(`/finance/invoices/${invoiceId}/send-reminder`, {
        channel: 'email',
      });
      if (data.success === false || data.status === 'failed') {
        throw new Error(data.message?.trim() || 'Reminder delivery failed');
      }

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'payment_reminder.sent',
        entityType: 'invoice',
        entityId: invoiceId,
      });
      return invoiceId;
    },
    onSuccess: () => toast.success('Reminder sent'),
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}
