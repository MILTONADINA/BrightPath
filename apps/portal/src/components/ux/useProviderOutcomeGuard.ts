/**
 * Feature 40 FR-010: one state holder for admin finance screens that start a
 * provider charge. Once the outcome is unknown, `locked` stays true for the
 * rest of the screen's life: the host disables its initiate/charge control
 * and shows ProviderOutcomePanel (check status only).
 */
import { useCallback, useState } from 'react';
import { isUnknownProviderStatus, unknownOutcomeFromError, type UxUnknownOutcome } from './ux-provider-outcome';

export interface ProviderOutcomeGuard {
  outcome: UxUnknownOutcome | null;
  locked: boolean;
  /** Call from the initiate mutation's onError. */
  recordInitiateError: (error: unknown, fallbackReference?: string | null) => void;
}

export function useProviderOutcomeGuard(paymentId: string | null, status: unknown, statusError: unknown): ProviderOutcomeGuard {
  const [fromInitiate, setFromInitiate] = useState<UxUnknownOutcome | null>(null);
  const recordInitiateError = useCallback((error: unknown, fallbackReference: string | null = null) => {
    const next = unknownOutcomeFromError(error, fallbackReference);
    if (next) setFromInitiate(next);
  }, []);
  const fromStatus = paymentId && (statusError || isUnknownProviderStatus(status)) ? { reference: paymentId } : null;
  const outcome = fromInitiate ?? fromStatus;
  return { outcome, locked: outcome !== null, recordInitiateError };
}
