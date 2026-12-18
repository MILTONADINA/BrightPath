/**
 * Clinical encounter data hooks (Feature 07, US-07.2).
 *
 * Backend only (`@/lib/clinical/clinical-api`), online only. Queries run only
 * while the release gate admits the read; mutations carry a stable intent per
 * payload so a retry replays instead of recording twice. Errors are typed by
 * envelope code (`toClinicalError`); no toast or log carries clinical content
 * or a learner identifier (FR-012).
 */

import { useCallback, useRef } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  correctClinicalEncounter,
  getClinicalEncounter,
  listClinicalEncounters,
  recordClinicalEncounter,
} from '@/lib/clinical/clinical-api';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { toClinicalError, toClinicalWriteError, type ClinicalError } from '@/lib/clinical/clinical-errors';
import { ClinicalIntentTracker } from '@/lib/clinical/clinical-intent';
import type {
  ClinicalEncounter,
  CorrectEncounterInput,
  RecordEncounterInput,
} from '@/lib/clinical/clinical-types';

export const clinicalEncounterKeys = {
  all: ['clinical', 'encounters'] as const,
  list: (limit: number) => ['clinical', 'encounters', 'list', limit] as const,
  detail: (id: string) => ['clinical', 'encounters', 'detail', id] as const,
};

/** Clinical data is kept in memory briefly and never persisted. */
const CLINICAL_QUERY_CACHE = { staleTime: 0, gcTime: 60_000 } as const;

async function typed<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toClinicalError(error);
  }
}

/** A write: an uncoded 408/5xx is not_confirmed and keeps its intent (INV-VERIFY-191). */
async function typedWrite<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toClinicalWriteError(error);
  }
}

/** Cursor-paged encounter list for the clinician's scope. */
export function useClinicalEncounterList(limit = 25) {
  const admitted = isClinicalOperationAdmitted('clinical-encounter-read');
  return useInfiniteQuery<
    Awaited<ReturnType<typeof listClinicalEncounters>>,
    ClinicalError
  >({
    queryKey: clinicalEncounterKeys.list(limit),
    queryFn: ({ pageParam }) =>
      typed(() =>
        listClinicalEncounters({ cursor: (pageParam as string | null) ?? null, limit }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: admitted,
    retry: false,
    ...CLINICAL_QUERY_CACHE,
  });
}

/** One encounter for the clinician detail screen. */
export function useClinicalEncounter(id: string | undefined) {
  const admitted = isClinicalOperationAdmitted('clinical-encounter-read');
  return useQuery<ClinicalEncounter, ClinicalError>({
    queryKey: clinicalEncounterKeys.detail(id ?? ''),
    queryFn: () => typed(() => getClinicalEncounter(id as string)),
    enabled: admitted && typeof id === 'string' && id !== '',
    retry: false,
    ...CLINICAL_QUERY_CACHE,
  });
}

/**
 * Hook-local intent tracker. The same payload keeps its intent across retries;
 * a changed payload gets a new one; a confirmed outcome settles it.
 */
function useIntentTracker() {
  const tracker = useRef<ClinicalIntentTracker | null>(null);
  if (tracker.current === null) tracker.current = new ClinicalIntentTracker();
  return tracker.current;
}

/** Record a new encounter (POST /clinical/encounters). */
export function useRecordClinicalEncounter() {
  const queryClient = useQueryClient();
  const intents = useIntentTracker();
  const mutation = useMutation<ClinicalEncounter, ClinicalError, RecordEncounterInput>({
    mutationFn: (input) =>
      typedWrite(() => recordClinicalEncounter(input, intents.intentFor(input))),
    onSuccess: () => {
      intents.settle();
      void queryClient.invalidateQueries({ queryKey: clinicalEncounterKeys.all });
    },
    onError: (error) => {
      // An indeterminate outcome keeps its intent so the retry replays it.
      if (error.kind !== 'not_confirmed') intents.settle();
    },
  });
  // reset() keeps an unconfirmed intent: reopening the form and sending the
  // same payload replays it instead of creating a second record.
  return mutation;
}

/** Correct an encounter against the version the author read. */
export function useCorrectClinicalEncounter(id: string) {
  const queryClient = useQueryClient();
  const intents = useIntentTracker();
  const mutation = useMutation<ClinicalEncounter, ClinicalError, CorrectEncounterInput>({
    mutationFn: (input) =>
      typedWrite(() => correctClinicalEncounter(id, input, intents.intentFor(input))),
    onSuccess: (encounter) => {
      intents.settle();
      queryClient.setQueryData(clinicalEncounterKeys.detail(id), encounter);
      void queryClient.invalidateQueries({ queryKey: clinicalEncounterKeys.all });
    },
    onError: (error) => {
      if (error.kind !== 'not_confirmed') intents.settle();
    },
  });
  /** Re-read the current version after a stale-base conflict. */
  const reloadCurrent = useCallback(
    () => queryClient.invalidateQueries({ queryKey: clinicalEncounterKeys.detail(id) }),
    [queryClient, id],
  );
  return { ...mutation, reloadCurrent };
}
