/**
 * React Query Hooks for Medical Records & Clinic - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as healthApi from '@/lib/api/health';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { ClinicVisit, ImmunizationRecord } from '@/lib/api/health';

// Clinic Visit Queries
export function useClinicVisits(params?: { studentId?: string; startDate?: string; endDate?: string; attendedBy?: string }) {
  return useQuery({ queryKey: ['clinic-visits', params], queryFn: () => healthApi.fetchClinicVisits(params || {}) });
}

export function useStudentClinicHistory(studentId: string) {
  return useQuery({ queryKey: ['clinic-history', studentId], queryFn: () => healthApi.getStudentClinicHistory(studentId), enabled: !!studentId });
}

export function useClinicStatistics(startDate?: string, endDate?: string) {
  return useQuery({ queryKey: ['clinic-stats', startDate, endDate], queryFn: () => healthApi.getClinicStatistics(startDate, endDate) });
}

// Immunization Queries
export function useImmunizationRecords(studentId: string) {
  return useQuery({ queryKey: ['immunizations', studentId], queryFn: () => healthApi.fetchImmunizationRecords(studentId), enabled: !!studentId });
}

export function useUpcomingVaccinations(daysAhead = 30) {
  return useQuery({ queryKey: ['upcoming-vaccinations', daysAhead], queryFn: () => healthApi.getUpcomingVaccinations(daysAhead) });
}

export function useImmunizationCoverage(vaccineNames?: string[]) {
  return useQuery({ queryKey: ['immunization-coverage', vaccineNames], queryFn: () => healthApi.getImmunizationCoverage(vaccineNames) });
}

// Health Profile Query
export function useStudentHealthProfile(studentId: string) {
  return useQuery({ queryKey: ['health-profile', studentId], queryFn: () => healthApi.getStudentHealthProfile(studentId), enabled: !!studentId });
}

// Mutations
export function useRecordClinicVisit() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (visit: Parameters<typeof healthApi.recordClinicVisit>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "clinic_visits");
      const result = await healthApi.recordClinicVisit(visit);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "clinic_visit.recorded", entityType: "clinic_visit", entityId: result?.id, details: { studentId: visit.student_id } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['clinic-visits'] }), queryClient.invalidateQueries({ queryKey: ['clinic-history'] })]); toast.success('Visit recorded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record visit'); },
  });
}

export function useUpdateClinicVisit() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<healthApi.ClinicVisit> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "clinic_visits", id);
      const result = await healthApi.updateClinicVisit(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "clinic_visit.updated", entityType: "clinic_visit", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['clinic-visits'] }); toast.success('Visit updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useRecordImmunization() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (record: Parameters<typeof healthApi.recordImmunization>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "immunization_records");
      const result = await healthApi.recordImmunization(record);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "immunization.recorded", entityType: "immunization_record", entityId: result?.id, details: { studentId: record.student_id, vaccine: record.vaccine_name } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['immunizations'] }), queryClient.invalidateQueries({ queryKey: ['health-profile'] })]); toast.success('Immunization recorded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record'); },
  });
}

export function useVerifyImmunization() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (recordId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "immunization_records", recordId);
      const result = await healthApi.verifyImmunization(recordId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "immunization.verified", entityType: "immunization_record", entityId: recordId, details: { verified: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['immunizations'] }); toast.success('Immunization verified'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to verify'); },
  });
}
