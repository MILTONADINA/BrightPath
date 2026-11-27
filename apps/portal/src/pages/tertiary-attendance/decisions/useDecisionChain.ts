/**
 * Loads what a decider must see before recording a version: the attendance
 * projection (evidence and projection_version), the backend's exam
 * eligibility answer and, when a decision exists, its current chain head.
 */
import { useQuery } from '@tanstack/react-query';
import {
  fetchTertiaryDecisionHistory,
  fetchTertiaryExamEligibility,
  fetchTertiaryProjection,
  TERTIARY_PAGE_LIMIT_MAX,
} from '@/lib/api/tertiary-attendance-decisions-api';
import {
  TERTIARY_QUERY_OPTIONS,
  tertiaryKeys,
  type TertiaryDecisionContext,
} from './decision-context';
import { chainHead } from './eligibility-form-helper';

export function examContextReady(context: TertiaryDecisionContext): boolean {
  return Boolean(
    context.learnerId && context.examRef && context.ruleId && context.examVersion !== null,
  );
}

export function useExamEligibility(context: TertiaryDecisionContext) {
  return useQuery({
    queryKey: tertiaryKeys.examEligibility(
      context.examRef,
      context.learnerId,
      context.examVersion,
      context.ruleId,
    ),
    queryFn: () =>
      fetchTertiaryExamEligibility({
        examRef: context.examRef,
        learnerId: context.learnerId,
        examVersion: context.examVersion as number,
        ruleId: context.ruleId,
      }),
    enabled: examContextReady(context),
    ...TERTIARY_QUERY_OPTIONS,
  });
}

export function useDecisionChain(context: TertiaryDecisionContext) {
  const projection = useQuery({
    queryKey: tertiaryKeys.projection(context.learnerId, context.cohortId),
    queryFn: () =>
      fetchTertiaryProjection({ learnerId: context.learnerId, cohortId: context.cohortId }),
    enabled: Boolean(context.learnerId && context.cohortId),
    ...TERTIARY_QUERY_OPTIONS,
  });
  const eligibility = useExamEligibility(context);
  const decisionId = eligibility.data?.decision_id ?? null;
  const history = useQuery({
    queryKey: tertiaryKeys.history(decisionId ?? '', null),
    queryFn: () =>
      fetchTertiaryDecisionHistory(decisionId as string, { limit: TERTIARY_PAGE_LIMIT_MAX }),
    enabled: Boolean(decisionId),
    ...TERTIARY_QUERY_OPTIONS,
  });
  const rows = history.data?.data ?? [];
  const current = decisionId
    ? (rows.find((r) => r.id === decisionId) ?? chainHead(rows))
    : null;

  const ready =
    Boolean(context.cohortId) &&
    examContextReady(context) &&
    projection.isSuccess &&
    eligibility.isSuccess &&
    (!decisionId || history.isSuccess);

  const error = projection.error ?? eligibility.error ?? history.error ?? null;
  const isPending =
    (projection.isPending && projection.fetchStatus !== 'idle') ||
    (eligibility.isPending && eligibility.fetchStatus !== 'idle') ||
    (Boolean(decisionId) && history.isPending);

  const reload = () => {
    void projection.refetch();
    void eligibility.refetch();
    if (decisionId) void history.refetch();
  };

  return { projection, eligibility, decisionId, current, ready, error, isPending, reload };
}
