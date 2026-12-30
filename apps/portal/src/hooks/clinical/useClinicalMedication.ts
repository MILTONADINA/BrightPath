/**
 * Clinical medication data hooks (Feature 07, US-07.3 order, US-07.4
 * administration). Order and administration are separate operations with
 * separate hooks: recording an order never records a dose, and a dose is
 * recorded only against one order version (FR-001, FR-004).
 *
 * Backend only, online only, nothing saved locally. Errors are typed by
 * envelope code; nothing here logs or toasts clinical content (FR-012).
 */

import { useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getClinicalMedicationOrder,
  recordClinicalAdministration,
  recordClinicalMedicationOrder,
} from '@/lib/clinical/clinical-api';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { toClinicalError, toClinicalWriteError, type ClinicalError } from '@/lib/clinical/clinical-errors';
import { ClinicalIntentTracker } from '@/lib/clinical/clinical-intent';
import type {
  ClinicalMedicationAdministration,
  ClinicalMedicationOrder,
  RecordAdministrationInput,
  RecordMedicationOrderInput,
} from '@/lib/clinical/clinical-types';

export const clinicalMedicationKeys = {
  all: ['clinical', 'medication-orders'] as const,
  order: (id: string) => ['clinical', 'medication-orders', 'detail', id] as const,
};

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

function useIntentTracker() {
  const tracker = useRef<ClinicalIntentTracker | null>(null);
  if (tracker.current === null) tracker.current = new ClinicalIntentTracker();
  return tracker.current;
}

/**
 * The current version of one order. Always re-read on mount and on demand:
 * an administration is checked against the current order at commit, so the
 * screen never trusts an older copy.
 */
export function useClinicalMedicationOrder(id: string | undefined) {
  const admitted = isClinicalOperationAdmitted('clinical-medication-order-read');
  return useQuery<ClinicalMedicationOrder, ClinicalError>({
    queryKey: clinicalMedicationKeys.order(id ?? ''),
    queryFn: () => typed(() => getClinicalMedicationOrder(id as string)),
    enabled: admitted && typeof id === 'string' && id !== '',
    retry: false,
    refetchOnWindowFocus: false,
    ...CLINICAL_QUERY_CACHE,
  });
}

/** Record a medication order version (POST /clinical/medication-orders). */
export function useRecordClinicalMedicationOrder() {
  const queryClient = useQueryClient();
  const intents = useIntentTracker();
  const mutation = useMutation<
    ClinicalMedicationOrder,
    ClinicalError,
    RecordMedicationOrderInput
  >({
    mutationFn: (input) =>
      typedWrite(() => recordClinicalMedicationOrder(input, intents.intentFor(input))),
    onSuccess: () => {
      intents.settle();
      void queryClient.invalidateQueries({ queryKey: clinicalMedicationKeys.all });
    },
    onError: (error) => {
      if (error.kind !== 'not_confirmed') intents.settle();
    },
  });
  // reset() keeps an unconfirmed intent: reopening the form and sending the
  // same payload replays it instead of creating a second record.
  return mutation;
}

/**
 * Record one administration against the order version the nurse read.
 * A replay of the same payload keeps the same intent, so a lost response or a
 * double click collapses to one event at the server (SC-003).
 */
export function useRecordClinicalAdministration(orderId: string) {
  const queryClient = useQueryClient();
  const intents = useIntentTracker();
  const mutation = useMutation<
    ClinicalMedicationAdministration,
    ClinicalError,
    RecordAdministrationInput
  >({
    mutationFn: (input) =>
      typedWrite(() => recordClinicalAdministration(orderId, input, intents.intentFor(input))),
    onSuccess: () => {
      intents.settle();
      void queryClient.invalidateQueries({ queryKey: clinicalMedicationKeys.order(orderId) });
    },
    onError: (error) => {
      if (error.kind !== 'not_confirmed') intents.settle();
    },
  });
  /** Re-read the current order after ORDER_VERSION_STALE. */
  const reloadOrder = useCallback(
    () => queryClient.invalidateQueries({ queryKey: clinicalMedicationKeys.order(orderId) }),
    [queryClient, orderId],
  );
  return { ...mutation, reloadOrder };
}
