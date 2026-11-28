import { useCallback, useRef, useState } from 'react';
import {
  CaseworkApiError,
  newCaseworkIntent,
  toCaseworkError,
} from '@/lib/api/tertiary-attendance-casework-api';
import type { CaseworkAction } from './CaseworkStates';

/**
 * One intent per logical request: the same intent id is reused on retry, and
 * renewed only after success or when the caller starts a new request.
 */
export function useCaseworkIntent() {
  const ref = useRef<string>(newCaseworkIntent());
  const renew = useCallback(() => {
    ref.current = newCaseworkIntent();
  }, []);
  return { current: () => ref.current, renew };
}

export function useCaseworkAction<T>(): CaseworkAction<T> {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<CaseworkApiError | null>(null);
  const [result, setResult] = useState<T | null>(null);
  const run = useCallback(async (fn: () => Promise<T>) => {
    setPending(true);
    setError(null);
    try {
      const value = await fn();
      setResult(value);
      return value;
    } catch (e) {
      setError(toCaseworkError(e));
      return null;
    } finally {
      setPending(false);
    }
  }, []);
  const reset = useCallback(() => {
    setError(null);
    setResult(null);
  }, []);
  return { pending, error, result, run, reset, setResult };
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string) => UUID_PATTERN.test(value.trim());
