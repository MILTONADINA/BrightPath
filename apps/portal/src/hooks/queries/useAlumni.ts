/**
 * React Query Hooks for Alumni Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as alumniApi from '@/lib/api/alumni';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { AlumniProfile, AlumniEvent, AlumniDonation } from '@/lib/api/alumni';

// Queries
export function useAlumniProfiles(filters?: { graduationYear?: number; search?: string; limit?: number }) { return useQuery({ queryKey: ['alumni', filters], queryFn: () => alumniApi.fetchAlumniProfiles(filters) }); }
export function useAlumniProfile(id: string) { return useQuery({ queryKey: ['alumni', id], queryFn: () => alumniApi.fetchAlumniById(id), enabled: !!id }); }
export function useAlumniEvents() { return useQuery({ queryKey: ['alumni-events'], queryFn: alumniApi.fetchAlumniEvents }); }
export function useAlumniDonations(alumniId?: string) { return useQuery({ queryKey: ['alumni-donations', alumniId], queryFn: () => alumniApi.fetchDonations(alumniId) }); }
export function useAlumniStats() { return useQuery({ queryKey: ['alumni-stats'], queryFn: alumniApi.getAlumniStats }); }

// Mutations
export function useCreateAlumniProfile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (alumniProfile: Parameters<typeof alumniApi.createAlumniProfile>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_profiles");
      const result = await alumniApi.createAlumniProfile(alumniProfile);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_profile.created", entityType: "alumni_profile", entityId: result?.id, details: { studentId: alumniProfile.student_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alumni'] }); toast.success('Alumni profile created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create profile'); },
  });
}

export function useUpdateAlumniProfile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<alumniApi.AlumniProfile> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "alumni_profiles", id);
      const result = await alumniApi.updateAlumniProfile(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_profile.updated", entityType: "alumni_profile", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alumni'] }); toast.success('Profile updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useRecordDonation() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (donation: Parameters<typeof alumniApi.recordDonation>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_donations");
      const result = await alumniApi.recordDonation(donation);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_donation.recorded", entityType: "alumni_donation", entityId: result?.id, details: { alumniId: donation.alumni_id, amount: donation.amount } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alumni-donations'] }); toast.success('Donation recorded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record donation'); },
  });
}

export function useCreateAlumniEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (event: Parameters<typeof alumniApi.createAlumniEvent>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_events");
      const result = await alumniApi.createAlumniEvent(event);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_event.created", entityType: "alumni_event", entityId: result?.id, details: { eventName: event.event_name } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alumni-events'] }); toast.success('Event created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create event'); },
  });
}
