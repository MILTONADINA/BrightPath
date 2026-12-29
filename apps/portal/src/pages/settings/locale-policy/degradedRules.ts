/**
 * The degraded-state rules of these screens (BP-GLOBAL-AC-005, INV-TRUTH-001):
 * a read is current only if it was asked in the present online period, an
 * answer asked in an earlier one is asked for again, and a write the server did
 * not answer for is indeterminate.
 */
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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

/**
 * The period each answer was asked in, held beside the answer so that the
 * cached value keeps the server's own shape.
 */
const askedIn = new WeakMap<object, number>();

export function useCurrentRead<T extends object>(
  connection: ReturnType<typeof useOnlinePeriod>,
  queryKey: readonly unknown[],
  read: () => Promise<T>,
  enabled: boolean,
) {
  const { online, period, latest } = connection;
  const query = useQuery({
    queryKey,
    enabled: enabled && online,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
    // Each answer must stay its own object: it is what the period is held by.
    structuralSharing: false,
    queryFn: async () => {
      const asked = latest.current;
      const answer = await read();
      askedIn.set(answer, asked);
      return answer;
    },
  });
  const asked = query.data ? askedIn.get(query.data) : undefined;
  // An answer from an earlier period (a read still in flight across a reconnect
  // or a return to the screen) is not accepted, and is asked for again here.
  const outdated =
    online && query.isSuccess && !query.isFetching && asked !== undefined && asked !== period;
  const { refetch } = query;
  useEffect(() => {
    if (outdated) void refetch();
  }, [outdated, refetch]);
  return { query, current: online && query.isSuccess && asked === period };
}

/**
 * FR-006: a 4xx refusal says nothing was written. A lost response, a timeout or
 * any 5xx does not say: the write may have committed, so it is indeterminate.
 */
export function writeOutcomeUnknown(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return localePolicyResponseLost(error) || status === 408 || (status !== undefined && status >= 500);
}
