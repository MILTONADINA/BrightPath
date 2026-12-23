/**
 * The subject screen's two reads, and when an answer may be called current
 * (BP-GLOBAL-AC-005, INV-TRUTH-001): only one asked for in this online period,
 * on this visit, that succeeded. Coming back online reads both again.
 */
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSubjects,
  fetchSubjectsInForce,
  localePolicyErrorKind,
} from '@/lib/api/locale-policy';

/** Numbers every visit and every return to being online. */
let periods = 0;

function useOnlinePeriod() {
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

export function useSubjectReads(organizationId: string | null, includeHistory: boolean) {
  const { online, period, latest } = useOnlinePeriod();
  const queryClient = useQueryClient();
  const options = {
    enabled: Boolean(organizationId) && online,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always' as const,
  };
  const list = useQuery({
    ...options,
    queryKey: ['locale-subjects', organizationId, includeHistory],
    queryFn: async () => {
      const asked = latest.current;
      return { asked, page: await fetchSubjects(organizationId as string, includeHistory) };
    },
  });
  // Subject versions in force on the school's calendar date today (BP-GLOBAL-AC-006).
  const inForce = useQuery({
    ...options,
    queryKey: ['locale-subjects-in-force', organizationId],
    queryFn: async () => {
      const asked = latest.current;
      return { asked, page: await fetchSubjectsInForce(organizationId as string) };
    },
  });

  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['locale-subjects', organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['locale-subjects-in-force', organizationId] });
  }, [period, organizationId, queryClient]);

  const listCurrent = online && list.isSuccess && list.data.asked === period;
  const answer = online && inForce.isSuccess && inForce.data.asked === period ? inForce.data.page : undefined;
  const failed = online && inForce.isError && !inForce.isFetching;
  const ids = new Set((answer?.data ?? []).map((s) => s.id));
  // A denied school keeps no protected rows on screen (feature 24, denied state).
  const denied = list.isError && localePolicyErrorKind(list.error) === 'denied';

  return {
    online,
    list,
    inForce,
    page: denied ? undefined : list.data?.page,
    listCurrent,
    onDate: answer?.on_date,
    inForceCount: ids.size,
    inForceComplete: answer?.meta.complete ?? false,
    checking: online && !answer && !failed,
    failed,
    /** "No" only when a complete current answer leaves the subject out. */
    inForceCell: (id: string) => {
      if (!online) return 'Unknown offline';
      if (answer) return ids.has(id) ? 'Yes' : answer.meta.complete ? 'No' : 'Unknown';
      return failed ? 'Unknown' : 'Checking…';
    },
  };
}
