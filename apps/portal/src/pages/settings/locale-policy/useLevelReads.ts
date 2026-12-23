/**
 * The level-structure screen's two reads, under the rules of degradedRules.ts:
 * only an answer asked for in this online period is shown as current, and coming
 * back online reads both again.
 */
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchLevelStructureInForce,
  fetchLevelStructures,
  localePolicyErrorKind,
} from '@/lib/api/locale-policy';
import { useOnlinePeriod } from './degradedRules';

export function useLevelReads(organizationId: string | null) {
  const { online, period, latest } = useOnlinePeriod();
  const queryClient = useQueryClient();
  const options = {
    enabled: Boolean(organizationId) && online,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always' as const,
  };
  const structures = useQuery({
    ...options,
    queryKey: ['locale-level-structures', organizationId],
    queryFn: async () => {
      const asked = latest.current;
      return { asked, page: await fetchLevelStructures(organizationId as string) };
    },
  });
  // The version in force today, decided on the school's calendar date (BP-GLOBAL-AC-006).
  const inForce = useQuery({
    ...options,
    queryKey: ['locale-level-in-force', organizationId],
    queryFn: async () => {
      const asked = latest.current;
      return { asked, view: await fetchLevelStructureInForce(organizationId as string) };
    },
  });

  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['locale-level-structures', organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['locale-level-in-force', organizationId] });
  }, [period, organizationId, queryClient]);

  const answer = online && inForce.isSuccess && inForce.data.asked === period ? inForce.data.view : undefined;
  const failed = online && inForce.isError && !inForce.isFetching;
  // A denied school keeps no protected rows on screen (feature 24, denied state).
  const denied = structures.isError && localePolicyErrorKind(structures.error) === 'denied';

  return {
    online,
    structures,
    inForce,
    rows: denied ? [] : (structures.data?.page.data ?? []),
    listCurrent: online && structures.isSuccess && structures.data.asked === period,
    answer,
    checking: online && Boolean(organizationId) && !answer && !failed,
    failed,
  };
}
