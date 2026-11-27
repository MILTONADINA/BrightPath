import { useCallback, useRef, useState } from 'react';
import {
  classifyAuditEvidenceError,
  type AuditEvidenceError,
} from '@/lib/api/auditEvidence';

export interface AuditRequestState<T> {
  data: T | null;
  error: AuditEvidenceError | null;
  pending: boolean;
  run: (task: () => Promise<T>) => Promise<T | null>;
  reset: () => void;
}

/**
 * One in-flight backend call with its classified error. Results live only in
 * component memory (never react-query cache, storage or a service worker), so
 * audit evidence and signed retrieval never outlive the view.
 */
export function useAuditRequest<T>(): AuditRequestState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<AuditEvidenceError | null>(null);
  const [pending, setPending] = useState(false);
  const latest = useRef(0);

  const run = useCallback(async (task: () => Promise<T>) => {
    const ticket = ++latest.current;
    setPending(true);
    setError(null);
    // A new call never leaves the previous result on screen.
    setData(null);
    try {
      const value = await task();
      if (ticket === latest.current) setData(value);
      return value;
    } catch (thrown) {
      const classified = await classifyAuditEvidenceError(thrown);
      if (ticket === latest.current) setError(classified);
      return null;
    } finally {
      if (ticket === latest.current) setPending(false);
    }
  }, []);

  const reset = useCallback(() => {
    latest.current += 1;
    setData(null);
    setError(null);
    setPending(false);
  }, []);

  return { data, error, pending, run, reset };
}
