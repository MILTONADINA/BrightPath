/**
 * useParentalConsent Hook
 *
 * React Query hooks for parental consent management.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchParentLinkedStudents,
  fetchConsentRecords,
  grantConsent,
  grantConsentsBatch,
  type LinkedStudent,
  type ConsentRecordWithStudent,
} from '@/lib/api/parent';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type { LinkedStudent, ConsentRecordWithStudent };

/**
 * Fetch parent's linked students
 */
export function useParentStudents() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['parent-students', profile?.id],
    queryFn: () => fetchParentLinkedStudents(profile!.id!),
    enabled: !!profile?.id,
  });
}

/**
 * Fetch consent records for parent
 */
export function useConsentRecords() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['consent-records', profile?.id],
    queryFn: () => fetchConsentRecords(profile!.id!),
    enabled: !!profile?.id,
  });
}

/**
 * Grant/revoke consent mutation
 */
export function useGrantConsent() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentId,
      consentType,
      granted,
    }: {
      studentId: string;
      consentType: string;
      granted: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error('Not authenticated');
      }
      return grantConsent(profile.id, profile.tenant_id, studentId, consentType, granted);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['consent-records'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to update consent: ${error.message}`);
    },
  });
}

/**
 * Submit multiple consents at once
 */
export function useSubmitConsents() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      consents: { student_id: string; consent_type: string; granted: boolean }[]
    ) => {
      if (!profile?.id) throw new Error('Not authenticated');
      await grantConsentsBatch(
        profile.id,
        consents.map((consent) => ({
          studentId: consent.student_id,
          consentType: consent.consent_type,
          granted: consent.granted,
        }))
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['consent-records'] });
      toast.success('Consent preferences saved');
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}
