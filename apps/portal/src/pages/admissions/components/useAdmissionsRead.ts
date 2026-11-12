/**
 * Online-only read state for admissions screens. Results live in component
 * memory only: nothing is cached, persisted or replayed (profile section 6).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { classifyAdmissionsError, type AdmissionsErrorInfo } from './admissions-errors';

export type AdmissionsReadStatus = 'loading' | 'ready' | 'error' | 'denied';

export interface AdmissionsReadState<T> {
  status: AdmissionsReadStatus;
  data: T | null;
  error: AdmissionsErrorInfo | null;
  reload: () => void;
}

export function useAdmissionsRead<T>(
  load: (() => Promise<T>) | null,
  deps: readonly unknown[],
): AdmissionsReadState<T> {
  const [status, setStatus] = useState<AdmissionsReadStatus>('loading');
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<AdmissionsErrorInfo | null>(null);
  const [tick, setTick] = useState(0);
  const latest = useRef(0);
  const refreshing = useRef(false);

  useEffect(() => {
    if (!load) return;
    const run = ++latest.current;
    // A refresh of already-shown data keeps it on screen (and keeps any form
    // outcome mounted); only a first load or a changed query shows "loading".
    if (!refreshing.current) setStatus('loading');
    refreshing.current = false;
    setError(null);
    load().then(
      (value) => {
        if (run !== latest.current) return;
        setData(value);
        setStatus('ready');
      },
      (err: unknown) => {
        if (run !== latest.current) return;
        const info = classifyAdmissionsError(err);
        setError(info);
        setStatus(info.kind === 'denied' ? 'denied' : 'error');
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const statusRef = useRef(status);
  statusRef.current = status;
  const reload = useCallback(() => {
    refreshing.current = statusRef.current === 'ready';
    setTick((t) => t + 1);
  }, []);
  return { status, data, error, reload };
}

/** The caller's own school leaf; the server re-checks it on every call. */
export function useAdmissionsOrganization(): string | null {
  const { getCurrentOrganizationId } = useAuth();
  return getCurrentOrganizationId();
}
