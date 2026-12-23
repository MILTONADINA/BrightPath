/**
 * The subject screen's two reads, under the rules of degradedRules.ts: only an
 * answer asked for in this online period is shown as current.
 */
import {
  fetchSubjects,
  fetchSubjectsInForce,
  localePolicyErrorKind,
} from '@/lib/api/locale-policy';
import { useCurrentRead, useOnlinePeriod } from './degradedRules';

export function useSubjectReads(organizationId: string | null, includeHistory: boolean) {
  const connection = useOnlinePeriod();
  const { online } = connection;
  const list = useCurrentRead(
    connection,
    ['locale-subjects', organizationId, includeHistory],
    () => fetchSubjects(organizationId as string, includeHistory),
    Boolean(organizationId),
  );
  // Subject versions in force on the school's calendar date today (BP-GLOBAL-AC-006).
  const inForce = useCurrentRead(
    connection,
    ['locale-subjects-in-force', organizationId],
    () => fetchSubjectsInForce(organizationId as string),
    Boolean(organizationId),
  );

  const answer = inForce.current ? inForce.query.data : undefined;
  const failed = online && inForce.query.isError && !inForce.query.isFetching;
  const ids = new Set((answer?.data ?? []).map((s) => s.id));
  // A denied school keeps no protected rows on screen (feature 24, denied state).
  const denied = list.query.isError && localePolicyErrorKind(list.query.error) === 'denied';

  return {
    online,
    list: list.query,
    inForce: inForce.query,
    page: denied ? undefined : list.query.data,
    listCurrent: list.current,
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
