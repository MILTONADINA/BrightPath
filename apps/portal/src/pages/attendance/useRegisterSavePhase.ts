/**
 * Feature 40 FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001) for the register save:
 * the save phase shown by PendingMutationStatus.
 *
 * It wraps the two backend calls of one register save. "confirmed" is set
 * only when the backend answers the entries write (the authoritative commit);
 * until then the phase is "pending", never success. A rejection with an HTTP
 * 4xx answer or the register's own "nothing was recorded" code is "failed";
 * a lost response, a 5xx or anything without a definite answer is "unknown"
 * (offer Check status with the save reference, never a blind re-submit).
 */
import { useCallback, useState } from 'react';
import type { UxMutationPhase } from '@/lib/ux/ux-contracts';

type SendOptions = { idempotencyKey: string };

/** The register's server code proving the save rolled back (see useAttendanceConflicts). */
export const REGISTER_NOT_SAVED_RETRYABLE = 'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE';

function httpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const e = error as { status?: unknown; response?: { status?: unknown } };
  const s = typeof e.response?.status === 'number' ? e.response.status : e.status;
  return typeof s === 'number' ? s : undefined;
}

function envelopeCode(error: unknown): string | undefined {
  const code = (error as { response?: { data?: { error?: { code?: unknown } } } } | null)?.response?.data?.error?.code;
  return typeof code === 'string' ? code : undefined;
}

/** Classify a failed register write into the phase the user is shown. */
export function classifyRegisterSaveFailure(error: unknown): Extract<UxMutationPhase, 'failed' | 'unknown'> {
  if (envelopeCode(error) === REGISTER_NOT_SAVED_RETRYABLE) return 'failed';
  const status = httpStatus(error);
  if (status !== undefined && status >= 400 && status < 500) return 'failed';
  return 'unknown';
}

export interface RegisterSavePhase<C, CR, B, BR> {
  phase: UxMutationPhase;
  reference: string | null;
  createAttendanceSession: (data: C, options?: SendOptions) => Promise<CR>;
  bulkUpsertAttendance: (records: B, options?: SendOptions) => Promise<BR>;
  /** Call when the draft changes: a new draft has no save outcome yet. */
  reset: () => void;
  /** Call after the register was re-read from the backend (Check status). */
  settle: () => void;
}

export function useRegisterSavePhase<C, CR, B, BR>(
  create: (data: C, options?: SendOptions) => Promise<CR>,
  bulk: (records: B, options?: SendOptions) => Promise<BR>,
): RegisterSavePhase<C, CR, B, BR> {
  const [phase, setPhase] = useState<UxMutationPhase>('idle');
  const [reference, setReference] = useState<string | null>(null);

  const createAttendanceSession = useCallback(
    async (data: C, options?: SendOptions) => {
      setPhase('pending');
      setReference(options?.idempotencyKey ?? null);
      try {
        // The session row alone is not the register commit: stay pending.
        return await create(data, options);
      } catch (error) {
        setPhase(classifyRegisterSaveFailure(error));
        throw error;
      }
    },
    [create],
  );

  const bulkUpsertAttendance = useCallback(
    async (records: B, options?: SendOptions) => {
      setPhase('pending');
      setReference(options?.idempotencyKey ?? null);
      try {
        const result = await bulk(records, options);
        setPhase('confirmed');
        return result;
      } catch (error) {
        setPhase(classifyRegisterSaveFailure(error));
        throw error;
      }
    },
    [bulk],
  );

  const reset = useCallback(() => {
    // Pending stays until the backend answers; unknown stays until the
    // register is re-read (settle), because the earlier write may have landed.
    setPhase((p) => (p === 'confirmed' || p === 'failed' ? 'idle' : p));
  }, []);

  const settle = useCallback(() => {
    setPhase('idle');
    setReference(null);
  }, []);

  return { phase, reference, createAttendanceSession, bulkUpsertAttendance, reset, settle };
}
