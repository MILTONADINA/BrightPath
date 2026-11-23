/**
 * React Query hooks for the counseling case screens (feature 10).
 *
 * Case content is confidential: queries keep no cache after unmount
 * (gcTime 0), never retry a denial, and are never persisted (no service
 * worker, no IndexedDB). A denied (404/403) answer is a terminal state.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@/lib/api/counseling-cases';

const CONFIDENTIAL = {
  gcTime: 0,
  staleTime: 0,
  refetchOnWindowFocus: false,
  retry: (failureCount: number, error: unknown) =>
    api.classifyCounselingError(error).kind === 'error' && failureCount < 1,
} as const;

export const counselingKeys = {
  referrals: (cursor: string | null) => ['counseling', 'referrals', 'mine', cursor] as const,
  summary: (caseId: string) => ['counseling', 'case', caseId, 'summary'] as const,
  notes: (caseId: string, cursor: string | null) =>
    ['counseling', 'case', caseId, 'notes', cursor] as const,
  holds: (caseId: string, cursor: string | null) =>
    ['counseling', 'case', caseId, 'holds', cursor] as const,
  received: (cursor: string | null) => ['counseling', 'disclosures', 'received', cursor] as const,
};

export function useMyReferrals(cursor: string | null) {
  return useQuery({
    queryKey: counselingKeys.referrals(cursor),
    queryFn: () => api.listMyReferrals(cursor),
    ...CONFIDENTIAL,
  });
}

export function useCreateReferral() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intentId }: { input: api.CreateReferralInput; intentId: string }) =>
      api.createReferral(input, intentId),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['counseling', 'referrals'] }); },
  });
}

export function useCaseSummary(caseId: string | undefined) {
  return useQuery({
    queryKey: counselingKeys.summary(caseId ?? ''),
    queryFn: () => api.getCaseSummary(caseId as string),
    enabled: Boolean(caseId),
    ...CONFIDENTIAL,
  });
}

export function useCaseNotes(caseId: string, cursor: string | null) {
  return useQuery({
    queryKey: counselingKeys.notes(caseId, cursor),
    queryFn: () => api.listCaseNotes(caseId, cursor),
    ...CONFIDENTIAL,
  });
}

export function useAppendCaseNote(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      intentId,
    }: {
      input: { body: string; base_version?: number };
      intentId: string;
    }) => api.appendCaseNote(caseId, input, intentId),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['counseling', 'case', caseId, 'notes'] }); },
  });
}

export function useSaveSupportPlan(caseId: string) {
  return useMutation({
    mutationFn: ({
      input,
      intentId,
    }: {
      input: { goals: string[]; base_version?: number };
      intentId: string;
    }) => api.saveSupportPlan(caseId, input, intentId),
  });
}

export function useShareSupportAction(caseId: string) {
  return useMutation({
    mutationFn: ({
      input,
      intentId,
    }: {
      input: { action: string; recipient_principal_id: string; consent_ref: string };
      intentId: string;
    }) => api.shareSupportAction(caseId, input, intentId),
  });
}

export function useWithdrawSupportShare(caseId: string) {
  return useMutation({
    mutationFn: ({ actionId, intentId }: { actionId: string; intentId: string }) =>
      api.withdrawSupportShare(caseId, actionId, intentId),
  });
}

export function useRecordSafetyAction(caseId: string) {
  return useMutation({
    mutationFn: ({
      input,
      intentId,
    }: {
      input: { action_code: string; recipient_principal_id: string };
      intentId: string;
    }) => api.recordSafetyAction(caseId, input, intentId),
  });
}

export function useRequestDisclosure(caseId: string) {
  return useMutation({
    mutationFn: ({ input, intentId }: { input: api.DisclosureRequestInput; intentId: string }) =>
      api.requestDisclosure(caseId, input, intentId),
  });
}

export function useDecideDisclosure(caseId: string) {
  return useMutation({
    mutationFn: ({
      disclosureId,
      input,
      intentId,
    }: {
      disclosureId: string;
      input: { decision: 'APPROVE' | 'REJECT'; policy_reason_code: string };
      intentId: string;
    }) => api.decideDisclosure(caseId, disclosureId, input, intentId),
  });
}

export function useReceivedDisclosures(cursor: string | null) {
  return useQuery({
    queryKey: counselingKeys.received(cursor),
    queryFn: () => api.listReceivedDisclosures(cursor),
    ...CONFIDENTIAL,
  });
}

export function useSafeguardingHolds(caseId: string, cursor: string | null) {
  return useQuery({
    queryKey: counselingKeys.holds(caseId, cursor),
    queryFn: () => api.listSafeguardingHolds(caseId, cursor),
    ...CONFIDENTIAL,
  });
}

export function usePlaceSafeguardingHold(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      intentId,
    }: {
      input: { purpose: string; retention_authority_ref: string; legal_hold?: boolean };
      intentId: string;
    }) => api.placeSafeguardingHold(caseId, input, intentId),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['counseling', 'case', caseId, 'holds'] }); },
  });
}

export function useReleaseSafeguardingHold(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      holdId,
      authorityRef,
      intentId,
    }: {
      holdId: string;
      authorityRef: string;
      intentId: string;
    }) => api.releaseSafeguardingHold(caseId, holdId, { authority_ref: authorityRef }, intentId),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['counseling', 'case', caseId, 'holds'] }); },
  });
}
