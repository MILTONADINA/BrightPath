/**
 * Both sides of a 409 for the conflict banner (feature 44): the state and
 * acceptance version the caller acted on, and the server's current one,
 * re-read after the conflict. The 409 body carries only a code, so the
 * current version always comes from a fresh GET, never from a guess.
 */
import { useCallback, useEffect, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ContributionFailure } from '@/lib/api/alumni-contribution-errors';
import type { ContributionDetail } from '@/lib/api/alumni-contributions';
import type { ContributionVersionView } from './ContributionDialogFeedback';

export function latestAcceptanceVersion(detail: ContributionDetail | undefined): number {
  return detail?.acceptance_versions?.[0]?.version_no ?? 0;
}

export function useContributionConflictView(
  detail: UseQueryResult<ContributionDetail>,
  failure: ContributionFailure | null,
) {
  const [seen, setSeen] = useState<ContributionVersionView | null>(null);

  const markSeen = useCallback(() => {
    if (!detail.data) return;
    setSeen({ state: detail.data.state, version: latestAcceptanceVersion(detail.data) });
  }, [detail.data]);

  const isConflict = failure?.kind === 'conflict';
  const { refetch } = detail;
  useEffect(() => {
    if (isConflict) void refetch();
  }, [isConflict, refetch]);

  const current: ContributionVersionView | null =
    isConflict && detail.data && !detail.isFetching
      ? { state: detail.data.state, version: latestAcceptanceVersion(detail.data) }
      : null;

  return { seen, markSeen, current };
}
