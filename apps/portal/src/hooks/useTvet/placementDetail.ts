/**
 * TVET placement detail hooks (feature 92: US-92.1/2/3/5/6).
 *
 * Reads are react-query queries over the backend API only. Mutations surface
 * their raw error to the caller (no generic toast): the screen maps the typed
 * `error.code` to the specific state the spec requires (evidence gap,
 * conflicted actor, under review, stale version, schema mismatch, denied).
 */
import { useCallback, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approvePlacement,
  fetchAssessmentRequirements,
  fetchPlacement,
  fetchResultHistory,
  fetchResultProjection,
  openPlacementAppeal,
  publishPlacementResult,
  recordPlacementAssessment,
  recordPlacementEvidence,
  recordPlacementOutcome,
  resolvePlacementAppeal,
  startPlacement,
  type AssessmentSubmissionInput,
  type OpenAppealInput,
  type PublishResultInput,
  type RecordOutcomeInput,
  type RecordPlacementEvidenceInput,
  type ResolveAppealInput,
} from '@/lib/api/tvet/placement-detail';

export const placementDetailKeys = {
  all: (id: string) => ['tvet-placement-detail', id] as const,
  record: (id: string) => ['tvet-placement-detail', id, 'record'] as const,
  requirements: (id: string) => ['tvet-placement-detail', id, 'assessment-requirements'] as const,
  results: (id: string) => ['tvet-placement-detail', id, 'results'] as const,
  projection: (id: string) => ['tvet-placement-detail', id, 'projection'] as const,
};

/** Typed refusals are deterministic: never auto-retry them. */
const noRetry = { retry: false } as const;

export function usePlacementRecord(id: string) {
  return useQuery({ queryKey: placementDetailKeys.record(id), queryFn: () => fetchPlacement(id), enabled: !!id, ...noRetry });
}

export function usePlacementAssessmentRequirements(id: string, enabled = true) {
  return useQuery({
    queryKey: placementDetailKeys.requirements(id),
    queryFn: () => fetchAssessmentRequirements(id),
    enabled: !!id && enabled,
    ...noRetry,
  });
}

/** Keyset-paged (<= 100 per page) immutable result history, newest first. */
export function usePlacementResultHistory(id: string, pageSize = 25) {
  return useInfiniteQuery({
    queryKey: [...placementDetailKeys.results(id), pageSize],
    queryFn: ({ pageParam }) => fetchResultHistory(id, { limit: pageSize, beforeVersion: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_before_version ?? undefined,
    enabled: !!id,
    ...noRetry,
  });
}

export function usePlacementResultProjection(id: string) {
  return useQuery({
    queryKey: placementDetailKeys.projection(id),
    queryFn: () => fetchResultProjection(id),
    enabled: !!id,
    ...noRetry,
  });
}

function useInvalidatePlacement(id: string) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: placementDetailKeys.all(id) });
    void queryClient.invalidateQueries({ queryKey: ['industry-attachments'] });
  }, [queryClient, id]);
}

/** Records the next evidence version. Settles (success or refusal) by re-reading. */
export function useRecordPlacementEvidence(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: RecordPlacementEvidenceInput; idempotencyKey: string }) =>
      recordPlacementEvidence(input, idempotencyKey),
    onSettled: invalidate,
  });
}

export function useApprovePlacement(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({
    mutationFn: (input: { intent_id: string; base_version: number; reason: string }) => approvePlacement(id, input),
    onSettled: invalidate,
  });
}

/** A refused start may have marked the placement under review: always re-read. */
export function useStartPlacement(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({ mutationFn: (input: { intent_id: string }) => startPlacement(id, input), onSettled: invalidate });
}

export function useRecordPlacementAssessment(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({
    mutationFn: (input: AssessmentSubmissionInput) => recordPlacementAssessment(id, input),
    onSettled: invalidate,
  });
}

export function useRecordPlacementOutcome(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({ mutationFn: (input: RecordOutcomeInput) => recordPlacementOutcome(id, input), onSettled: invalidate });
}

export function usePublishPlacementResult(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({ mutationFn: (input: PublishResultInput) => publishPlacementResult(id, input), onSettled: invalidate });
}

export function useOpenPlacementAppeal(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({ mutationFn: (input: OpenAppealInput) => openPlacementAppeal(id, input), onSettled: invalidate });
}

export function useResolvePlacementAppeal(id: string) {
  const invalidate = useInvalidatePlacement(id);
  return useMutation({
    mutationFn: ({ appealId, input }: { appealId: string; input: ResolveAppealInput }) =>
      resolvePlacementAppeal(id, appealId, input),
    onSettled: invalidate,
  });
}

/**
 * One operation identity per decision. The same intent is kept across a retry
 * of an indeterminate failure (network/timeout/5xx) so the server replays the
 * stored decision; it is renewed after success or a definitive typed refusal
 * (re-using an intent with a changed body is an idempotency conflict).
 */
export function useOperationIntent() {
  const ref = useRef<string>(crypto.randomUUID());
  const [, setTick] = useState(0);
  const renew = useCallback(() => {
    ref.current = crypto.randomUUID();
    setTick((t) => t + 1);
  }, []);
  return { intent: ref.current, renew } as const;
}
