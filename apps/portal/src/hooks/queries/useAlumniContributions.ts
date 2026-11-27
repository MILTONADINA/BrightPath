// React Query hooks for alumni contribution families (feature 44).
//
// Reads are server-paged (keyset, <= 100 rows). Mutations invalidate the
// contribution lists and the touched record only after the server answered;
// nothing is cached, queued or replayed offline (LB-18: the portal is
// online-only, spec "Security, Privacy & Offline").

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  acceptAlumniContribution,
  completeAlumniContribution,
  completeAlumniEngagement,
  correctAlumniContribution,
  getAlumniContribution,
  linkAlumniFinanceContribution,
  listAlumniContributions,
  offerAlumniContribution,
  scheduleAlumniEngagement,
  type ContributionAcceptInput,
  type ContributionCompleteInput,
  type ContributionCorrectInput,
  type ContributionFinanceLinkInput,
  type ContributionListParams,
  type ContributionOfferInput,
  type EngagementCompleteInput,
  type EngagementScheduleInput,
} from '@/lib/api/alumni-contributions';

export const alumniContributionKeys = {
  all: ['alumni', 'contributions'] as const,
  lists: () => [...alumniContributionKeys.all, 'list'] as const,
  list: (params: ContributionListParams) => [...alumniContributionKeys.lists(), params] as const,
  details: () => [...alumniContributionKeys.all, 'detail'] as const,
  detail: (id: string) => [...alumniContributionKeys.details(), id] as const,
};

/**
 * Staff roles matching the backend `@Roles(ADMIN, PRINCIPAL)`. Grants are
 * deny-by-default (OWNER-GRANT-001 undecided): any other caller sees no
 * contribution action at all (absent, not disabled). The role label is a
 * presentation gate only; the backend remains the authority.
 */
export const CONTRIBUTION_STAFF_ROLES = ['admin', 'principal'] as const;

export function useContributionStaffAccess(): boolean {
  const auth = useAuth() as { hasAnyRole?: (roles: string[]) => boolean };
  return typeof auth.hasAnyRole === 'function'
    ? auth.hasAnyRole([...CONTRIBUTION_STAFF_ROLES])
    : false;
}

export function useAlumniContributionPage(params: ContributionListParams, enabled = true) {
  return useQuery({
    queryKey: alumniContributionKeys.list(params),
    queryFn: () => listAlumniContributions(params),
    enabled,
    // No auto-refresh (UX: low bandwidth); a failed read is never retried
    // into a silent empty table.
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useAlumniContribution(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: alumniContributionKeys.detail(id ?? ''),
    queryFn: () => getAlumniContribution(id as string),
    enabled: Boolean(id) && enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

function useInvalidateContribution() {
  const queryClient = useQueryClient();
  return (id?: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: alumniContributionKeys.lists() }),
      id
        ? queryClient.invalidateQueries({ queryKey: alumniContributionKeys.detail(id) })
        : Promise.resolve(),
    ]);
}

/** Mutations never auto-retry: a retry is an explicit replay of the same intent. */
const NO_RETRY = { retry: false } as const;

export function useOfferAlumniContribution() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ alumniId, input }: { alumniId: string; input: ContributionOfferInput }) =>
      offerAlumniContribution(alumniId, input),
    onSuccess: () => invalidate(),
  });
}

export function useAcceptAlumniContribution() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ id, input }: { id: string; input: ContributionAcceptInput }) =>
      acceptAlumniContribution(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}

export function useLinkAlumniFinanceContribution() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: (input: ContributionFinanceLinkInput) => linkAlumniFinanceContribution(input),
    onSuccess: () => invalidate(),
  });
}

export function useCompleteAlumniContribution() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ id, input }: { id: string; input: ContributionCompleteInput }) =>
      completeAlumniContribution(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}

export function useCorrectAlumniContribution() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ id, input }: { id: string; input: ContributionCorrectInput }) =>
      correctAlumniContribution(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}

/** Engagement (service) OFFERED -> SCHEDULED (US-44.1). Never retried implicitly. */
export function useScheduleAlumniEngagement() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ id, input }: { id: string; input: EngagementScheduleInput }) =>
      scheduleAlumniEngagement(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}

/** Engagement SCHEDULED -> COMPLETED_EVIDENCED with its own evidence reference. */
export function useCompleteAlumniEngagement() {
  const invalidate = useInvalidateContribution();
  return useMutation({
    ...NO_RETRY,
    mutationFn: ({ id, input }: { id: string; input: EngagementCompleteInput }) =>
      completeAlumniEngagement(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}
