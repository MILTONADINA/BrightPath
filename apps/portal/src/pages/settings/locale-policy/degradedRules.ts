/**
 * The degraded-state rules the level-structure and subject screens share
 * (BP-GLOBAL-AC-005, INV-TRUTH-001): a read is current only if it was asked in
 * the present online period, and a write the server did not answer for is
 * indeterminate.
 */
import { useEffect, useRef, useState } from 'react';
import { localePolicyResponseLost } from '@/lib/api/locale-policy';

/** Numbers every visit and every return to being online. */
let periods = 0;

export function useOnlinePeriod() {
  const [state, setState] = useState(() => ({ online: navigator.onLine, period: ++periods }));
  const latest = useRef(state.period);
  useEffect(() => {
    const up = () => {
      latest.current = ++periods;
      setState({ online: true, period: latest.current });
    };
    const down = () => setState((s) => ({ ...s, online: false }));
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return { ...state, latest };
}

/** A server error does not say whether the write happened: it stays indeterminate. */
export function writeOutcomeUnknown(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return localePolicyResponseLost(error) || (status !== undefined && status >= 500);
}
