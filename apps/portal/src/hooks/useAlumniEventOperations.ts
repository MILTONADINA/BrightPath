/**
 * Feature 46 staff operations hooks (US-46.4..US-46.7).
 *
 * Reads are keyset pages and are not retained after the screen unmounts
 * (`gcTime: 0`): the portal is online-only for these operations and caches
 * nothing. Writes go through `useAlumniIntentMutation`, which binds one
 * stable intent id to one (operation, content) pair: a retry after a lost
 * response or a timeout REUSES that intent so the backend replays the original
 * receipt. A definitive answer (success, refusal, conflict) retires the intent.
 */
import { useCallback, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelAlumniGuest,
  cancelAlumniReservation,
  correctAlumniCheckIn,
  decideAlumniAttendance,
  fetchAlumniAccommodationBasis,
  fetchAlumniEventSummary,
  fetchAlumniOperationsView,
  listAlumniEventReservations,
  listAlumniReservationTransitions,
  recordAlumniAccommodation,
  recordAlumniCheckIn,
  requestAlumniReservation,
  type AlumniAccommodationInput,
  type AlumniAttendanceDecisionInput,
  type AlumniCheckInCorrectionInput,
  type AlumniCheckInInput,
  type AlumniReservationRequestInput,
} from '@/lib/api/alumni-event-operations';
import {
  classifyAlumniError,
  keepsIntent,
  type ClassifiedAlumniError,
} from '@/pages/alumni/events/operations/operation-state';

export const alumniEventOpsKeys = {
  all: (eventId: string) => ['alumni-event-ops', eventId] as const,
  summary: (eventId: string) => ['alumni-event-ops', eventId, 'summary'] as const,
  reservations: (eventId: string, cursor: string | null) =>
    ['alumni-event-ops', eventId, 'reservations', cursor] as const,
  transitions: (eventId: string, reservationId: string) =>
    ['alumni-event-ops', eventId, 'transitions', reservationId] as const,
  operations: (eventId: string, cursor: string | null) =>
    ['alumni-event-ops', eventId, 'operations-view', cursor] as const,
  basis: (eventId: string, reservationId: string) =>
    ['alumni-event-ops', eventId, 'basis', reservationId] as const,
};

const NO_RETENTION = { gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false } as const;

export function useAlumniEventSummary(eventId: string) {
  return useQuery({
    queryKey: alumniEventOpsKeys.summary(eventId),
    queryFn: () => fetchAlumniEventSummary(eventId),
    enabled: !!eventId,
    ...NO_RETENTION,
  });
}

export function useAlumniEventReservations(eventId: string, cursor: string | null) {
  return useQuery({
    queryKey: alumniEventOpsKeys.reservations(eventId, cursor),
    queryFn: () => listAlumniEventReservations(eventId, { limit: 25, cursor }),
    enabled: !!eventId,
    ...NO_RETENTION,
  });
}

export function useAlumniReservationTransitions(eventId: string, reservationId: string | null) {
  return useQuery({
    queryKey: alumniEventOpsKeys.transitions(eventId, reservationId ?? ''),
    queryFn: () => listAlumniReservationTransitions(reservationId as string),
    enabled: !!eventId && !!reservationId,
    ...NO_RETENTION,
  });
}

export function useAlumniOperationsView(eventId: string, cursor: string | null) {
  return useQuery({
    queryKey: alumniEventOpsKeys.operations(eventId, cursor),
    queryFn: () => fetchAlumniOperationsView(eventId, { limit: 25, cursor }),
    enabled: !!eventId,
    ...NO_RETENTION,
  });
}

/** Fetched only on an explicit operator request; a 404 resolves to `null` (absent). */
export function useAlumniAccommodationBasis(eventId: string, reservationId: string | null) {
  return useQuery({
    queryKey: alumniEventOpsKeys.basis(eventId, reservationId ?? ''),
    queryFn: () => fetchAlumniAccommodationBasis(reservationId as string),
    enabled: !!eventId && !!reservationId,
    ...NO_RETENTION,
  });
}

export interface AlumniIntentMutation<TVars, TResult> {
  run: (vars: TVars) => Promise<TResult | undefined>;
  isPending: boolean;
  error: ClassifiedAlumniError | null;
  result: TResult | undefined;
  /** The intent a retry of `vars` would reuse (undefined when none is pending). */
  pendingIntent: (vars: TVars) => string | undefined;
  reset: () => void;
}

export function useAlumniIntentMutation<TVars, TResult>(
  eventId: string,
  operation: string,
  send: (vars: TVars, intentId: string) => Promise<TResult>,
): AlumniIntentMutation<TVars, TResult> {
  const queryClient = useQueryClient();
  const intents = useRef(new Map<string, string>());
  const [error, setError] = useState<ClassifiedAlumniError | null>(null);
  const keyOf = useCallback((vars: TVars) => `${operation}:${JSON.stringify(vars)}`, [operation]);
  const mutation = useMutation({
    mutationFn: ({ vars, intentId }: { vars: TVars; intentId: string }) => send(vars, intentId),
  });

  const run = useCallback(
    async (vars: TVars) => {
      const key = keyOf(vars);
      const intentId = intents.current.get(key) ?? crypto.randomUUID();
      intents.current.set(key, intentId);
      setError(null);
      try {
        const result = await mutation.mutateAsync({ vars, intentId });
        intents.current.delete(key);
        await queryClient.invalidateQueries({ queryKey: alumniEventOpsKeys.all(eventId) });
        return result;
      } catch (caught) {
        const classified = classifyAlumniError(caught, 'write');
        if (!keepsIntent(classified)) intents.current.delete(key);
        setError(classified);
        return undefined;
      }
    },
    [eventId, keyOf, mutation, queryClient],
  );

  return {
    run,
    isPending: mutation.isPending,
    error,
    result: mutation.data,
    pendingIntent: (vars: TVars) => intents.current.get(keyOf(vars)),
    reset: () => {
      setError(null);
      mutation.reset();
    },
  };
}

export const useRequestAlumniReservation = (eventId: string) =>
  useAlumniIntentMutation(eventId, 'reservation.request', (vars: AlumniReservationRequestInput, intent) =>
    requestAlumniReservation(eventId, vars, intent),
  );

export const useCancelAlumniReservation = (eventId: string) =>
  useAlumniIntentMutation(eventId, 'reservation.cancel', (vars: { reservationId: string }, intent) =>
    cancelAlumniReservation(vars.reservationId, intent),
  );

export const useCancelAlumniGuest = (eventId: string) =>
  useAlumniIntentMutation(
    eventId,
    'guest.cancel',
    (vars: { reservationId: string; guestId: string }, intent) =>
      cancelAlumniGuest(vars.reservationId, vars.guestId, intent),
  );

export const useRecordAlumniCheckIn = (eventId: string) =>
  useAlumniIntentMutation(eventId, 'checkin.record', (vars: AlumniCheckInInput, intent) =>
    recordAlumniCheckIn(eventId, vars, intent),
  );

export const useCorrectAlumniCheckIn = (eventId: string) =>
  useAlumniIntentMutation(
    eventId,
    'checkin.correct',
    (vars: { checkInId: string } & AlumniCheckInCorrectionInput, intent) =>
      correctAlumniCheckIn(vars.checkInId, { reason: vars.reason }, intent),
  );

export const useDecideAlumniAttendance = (eventId: string) =>
  useAlumniIntentMutation(eventId, 'attendance.decide', (vars: AlumniAttendanceDecisionInput, intent) =>
    decideAlumniAttendance(eventId, vars, intent),
  );

export const useRecordAlumniAccommodation = (eventId: string) =>
  useAlumniIntentMutation(
    eventId,
    'accommodation.record',
    (vars: { reservationId: string } & AlumniAccommodationInput, intent) =>
      recordAlumniAccommodation(
        vars.reservationId,
        { operational_adjustment: vars.operational_adjustment, protected_basis: vars.protected_basis },
        intent,
      ),
  );
