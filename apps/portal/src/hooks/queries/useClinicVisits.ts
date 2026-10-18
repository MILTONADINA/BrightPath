/**
 * React Query Hooks for Clinic Visits - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as healthApi from '@/lib/api/health';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { ClinicVisit } from '@/lib/api/health';

export function useClinicVisits(params?: { studentId?: string; startDate?: string; endDate?: string }) {
  return useQuery({ queryKey: ['clinic-visits', params], queryFn: () => healthApi.fetchClinicVisits(params || {}) });
}

export function useCreateClinicVisit() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (visit: Parameters<typeof healthApi.recordClinicVisit>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "clinic_visits");
      const result = await healthApi.recordClinicVisit(visit);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "clinic_visit.created", entityType: "clinic_visit", entityId: result?.id, details: { studentId: visit.student_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['clinic-visits'] }); toast.success('Visit logged successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to log visit'); },
  });
}
