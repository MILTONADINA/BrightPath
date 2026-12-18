/**
 * FR-004 / US-05.4 / FR-011: provider-owned TOTP ceremony for the portal.
 *
 * Wraps the BFF MFA client (enrol, challenge, replace, remove) with:
 *  - one stable intent id per attempt. The same attempt (same action and
 *    inputs) retried after a lost response, an outage or while offline reuses
 *    its intent id, so the server's idempotency record answers instead of a
 *    second effect. A definitive server answer ends the attempt.
 *  - single-flight submit: while one ceremony request is in flight, any
 *    further submit returns that same promise and never starts a second one.
 *  - error mapping by response code, never by HTTP status (step-up, 409
 *    concurrent setup, 422 no weaker fallback, last factor, generic).
 *
 * BrightPath never generates, stores or verifies a seed or a code. The hook
 * keeps no enrolment artifact: the otpauth URI is returned to the caller once
 * and is never logged, stored, cached or sent to analytics. Only TOTP is ever
 * requested; there is no SMS or email path.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { newIntentId } from '@/lib/api/auth/web-session';
import {
  mapMfaError,
  offlineError,
  type MfaAction,
  type MfaCeremonyError,
} from '@/components/auth-ceremonies/mfa/mfa-error-map';
import {
  bffMfaTransport,
  MfaTransportError,
  type MfaEnrolment,
  type MfaResult,
  type MfaTransport,
} from '@/components/auth-ceremonies/mfa/mfa-transport';

export type { MfaAction, MfaCeremonyError, MfaEnrolment, MfaResult, MfaTransport };

export type MfaOutcome<T> = { ok: true; value: T } | { ok: false; error: MfaCeremonyError };

interface Attempt {
  action: MfaAction;
  fingerprint: string;
  intentId: string;
}

export interface UseProviderMfaCeremonyOptions {
  /** Test seam; production uses the BFF transport. */
  transport?: MfaTransport;
  /** Test seam; production reads navigator.onLine. */
  isOnline?: () => boolean;
  /** Test seam; production uses the shared intent id generator. */
  makeIntentId?: () => string;
}

const browserOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** Opaque fingerprint of an attempt's inputs, held only in memory. */
function fingerprintOf(parts: readonly string[]): string {
  return parts.map((p) => `${p.length}:${p}`).join('|');
}

export function useProviderMfaCeremony(options: UseProviderMfaCeremonyOptions = {}) {
  const transport = options.transport ?? bffMfaTransport;
  const isOnline = options.isOnline ?? browserOnline;
  const makeIntentId = options.makeIntentId ?? newIntentId;

  const [pending, setPending] = useState<MfaAction | null>(null);
  const [error, setError] = useState<MfaCeremonyError | null>(null);
  const attempt = useRef<Attempt | null>(null);
  const inFlight = useRef<Promise<MfaOutcome<unknown>> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      attempt.current = null;
    };
  }, []);

  const intentFor = useCallback(
    (action: MfaAction, fingerprint: string): string => {
      const current = attempt.current;
      if (current && current.action === action && current.fingerprint === fingerprint) {
        return current.intentId;
      }
      const next = { action, fingerprint, intentId: makeIntentId() };
      attempt.current = next;
      return next.intentId;
    },
    [makeIntentId],
  );

  const run = useCallback(
    <T,>(action: MfaAction, parts: readonly string[], send: (intentId: string) => Promise<T>) => {
      if (inFlight.current) return inFlight.current as Promise<MfaOutcome<T>>;

      const fingerprint = fingerprintOf(parts);
      const intentId = intentFor(action, fingerprint);

      if (!isOnline()) {
        const failure = offlineError();
        setError(failure);
        return Promise.resolve<MfaOutcome<T>>({ ok: false, error: failure });
      }

      setPending(action);
      setError(null);
      const promise = (async (): Promise<MfaOutcome<T>> => {
        try {
          const value = await send(intentId);
          attempt.current = null;
          return { ok: true, value };
        } catch (caught) {
          const code = caught instanceof MfaTransportError ? caught.code : null;
          const failure = mapMfaError(action, code);
          if (!failure.keepIntent) attempt.current = null;
          if (mounted.current) setError(failure);
          return { ok: false, error: failure };
        } finally {
          inFlight.current = null;
          if (mounted.current) setPending(null);
        }
      })();
      inFlight.current = promise as Promise<MfaOutcome<unknown>>;
      return promise;
    },
    [intentFor, isOnline],
  );

  const enroll = useCallback(
    (friendlyName: string) =>
      run('enroll', [friendlyName], (intentId) => transport.enroll(friendlyName, intentId)),
    [run, transport],
  );

  const challenge = useCallback(
    (factorId: string, code: string) =>
      run('challenge', [factorId, code], (intentId) => transport.challenge(factorId, code, intentId)),
    [run, transport],
  );

  const replace = useCallback(
    (factorId: string, replacementFactorId: string) =>
      run('replace', [factorId, replacementFactorId], (intentId) =>
        transport.replace(factorId, replacementFactorId, intentId),
      ),
    [run, transport],
  );

  const remove = useCallback(
    (factorId: string) => run('remove', [factorId], (intentId) => transport.remove(factorId, intentId)),
    [run, transport],
  );

  const clearError = useCallback(() => setError(null), []);

  const verify = useCallback(
    (factorId: string, code: string) =>
      run('verify', [factorId, code], (intentId) => transport.verify(factorId, code, intentId)),
    [run, transport],
  );

  return { enroll, verify, challenge, replace, remove, pending, busy: pending !== null, error, clearError };
}

export type ProviderMfaCeremony = ReturnType<typeof useProviderMfaCeremony>;
