/**
 * TVET placement logbook attestation hooks (feature-92 US-92.4, US-92.7).
 *
 * The portal view is online-only: nothing here caches writes or replays them.
 * Mutations never auto-retry (a stale version must be reloaded and decided
 * again by a person) and every success invalidates the server reads so the UI
 * shows only what the server now holds.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAttachmentById } from '@/lib/api/tvet/attachments';
import {
  attestLogbookEntryAsSupervisor,
  fetchLogbookClaimState,
  fetchLogbookHistoryRows,
  fetchLogSyncDevices,
  fetchPlacementCaseCatalogue,
  fetchPlacementCases,
  fetchSupervisorPlacementView,
  openPlacementCase,
  raiseLogbookDispute,
  resolveLogbookDispute,
  routePlacementCase,
  type AttestInput,
  type DisputeInput,
  type OpenCaseInput,
  type ResolveDisputeInput,
  type RouteCaseInput,
} from '@/lib/api/tvet/logbook-attest';

export const logbookAttestKeys = {
  all: ['tvet-logbook-attest'] as const,
  view: (placementId: string, page: number) =>
    ['tvet-logbook-attest', 'view', placementId, page] as const,
  claim: (entryId: string) => ['tvet-logbook-attest', 'claim', entryId] as const,
  history: (placementId: string) => ['tvet-logbook-attest', 'history', placementId] as const,
  devices: (placementId: string) => ['tvet-logbook-attest', 'devices', placementId] as const,
  cases: (placementId: string, cursor?: string) =>
    ['tvet-logbook-attest', 'cases', placementId, cursor ?? null] as const,
  catalogue: ['tvet-logbook-attest', 'case-catalogue'] as const,
  placementVersion: (placementId: string) =>
    ['tvet-logbook-attest', 'placement-version', placementId] as const,
};

/** Do not retry authorization or conflict answers; they are decisions, not glitches. */
const noRetryOnDecision = (count: number, error: unknown) => {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status && status >= 400 && status < 500) return false;
  return count < 2;
};

export function useSupervisorPlacementView(placementId: string | undefined, page = 1) {
  return useQuery({
    queryKey: logbookAttestKeys.view(placementId ?? '', page),
    queryFn: () => fetchSupervisorPlacementView(placementId as string, page),
    enabled: !!placementId,
    retry: noRetryOnDecision,
  });
}

export function useLogbookClaimState(entryId: string | undefined) {
  return useQuery({
    queryKey: logbookAttestKeys.claim(entryId ?? ''),
    queryFn: () => fetchLogbookClaimState(entryId as string),
    enabled: !!entryId,
    retry: noRetryOnDecision,
  });
}

export function useLogbookHistoryRows(placementId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: logbookAttestKeys.history(placementId ?? ''),
    queryFn: () => fetchLogbookHistoryRows(placementId as string),
    enabled: !!placementId && enabled,
    retry: noRetryOnDecision,
  });
}

/** Learner door only; callers keep it disabled for staff (deny by default). */
export function useLogSyncDevices(placementId: string | undefined, enabled = false) {
  return useQuery({
    queryKey: logbookAttestKeys.devices(placementId ?? ''),
    queryFn: () => fetchLogSyncDevices(placementId as string),
    enabled: !!placementId && enabled,
    retry: noRetryOnDecision,
  });
}

export function usePlacementCases(placementId: string | undefined, cursor?: string) {
  return useQuery({
    queryKey: logbookAttestKeys.cases(placementId ?? '', cursor),
    queryFn: () => fetchPlacementCases(placementId as string, cursor, 100),
    enabled: !!placementId,
    retry: noRetryOnDecision,
  });
}

export function usePlacementCaseCatalogue() {
  return useQuery({
    queryKey: logbookAttestKeys.catalogue,
    queryFn: fetchPlacementCaseCatalogue,
    staleTime: 5 * 60 * 1000,
    retry: noRetryOnDecision,
  });
}

/** The placement version a recovery case is opened against (null when not returned). */
export function usePlacementVersion(placementId: string | undefined) {
  return useQuery({
    queryKey: logbookAttestKeys.placementVersion(placementId ?? ''),
    queryFn: async () => {
      const row = await fetchAttachmentById(placementId as string);
      const v = (row as { placement_version?: unknown })?.placement_version;
      return typeof v === 'number' && v >= 1 ? v : null;
    },
    enabled: !!placementId,
    retry: noRetryOnDecision,
  });
}

function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: logbookAttestKeys.all });
}

export function useSupervisorAttest() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: AttestInput) => attestLogbookEntryAsSupervisor(input),
    retry: false,
    onSettled: () => void invalidate(),
  });
}

export function useRaiseLogbookDispute() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: DisputeInput) => raiseLogbookDispute(input),
    retry: false,
    onSettled: () => void invalidate(),
  });
}

export function useResolveLogbookDispute() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: ResolveDisputeInput) => resolveLogbookDispute(input),
    retry: false,
    onSettled: () => void invalidate(),
  });
}

export function useOpenPlacementCase() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: OpenCaseInput) => openPlacementCase(input),
    retry: false,
    onSettled: () => void invalidate(),
  });
}

export function useRoutePlacementCase() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: RouteCaseInput) => routePlacementCase(input),
    retry: false,
    onSettled: () => void invalidate(),
  });
}
