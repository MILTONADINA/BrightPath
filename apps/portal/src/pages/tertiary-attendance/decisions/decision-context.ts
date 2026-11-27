/**
 * The record context every Feature 86 decision panel reads: which learner,
 * cohort, exam version, eligibility rule version and session policy the
 * staff member is looking at. Kept in the URL so a view can be shared and
 * reloaded; nothing is cached offline (online-only screens).
 */
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface TertiaryDecisionContext {
  learnerId: string;
  cohortId: string;
  examRef: string;
  examVersion: number | null;
  ruleId: string;
  sessionPolicyId: string;
}

export const EMPTY_DECISION_CONTEXT: TertiaryDecisionContext = {
  learnerId: '',
  cohortId: '',
  examRef: '',
  examVersion: null,
  ruleId: '',
  sessionPolicyId: '',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/** Query-string keys, matching the backend parameter names. */
const KEYS = {
  learnerId: 'learner_id',
  cohortId: 'cohort_id',
  examRef: 'exam_ref',
  examVersion: 'exam_version',
  ruleId: 'rule_id',
  sessionPolicyId: 'session_policy_id',
} as const;

function readUuid(params: URLSearchParams, key: string): string {
  const raw = params.get(key) ?? '';
  return isUuid(raw) ? raw : '';
}

export function parseDecisionContext(params: URLSearchParams): TertiaryDecisionContext {
  const versionRaw = Number(params.get(KEYS.examVersion));
  return {
    learnerId: readUuid(params, KEYS.learnerId),
    cohortId: readUuid(params, KEYS.cohortId),
    examRef: readUuid(params, KEYS.examRef),
    examVersion: Number.isInteger(versionRaw) && versionRaw >= 1 ? versionRaw : null,
    ruleId: readUuid(params, KEYS.ruleId),
    sessionPolicyId: readUuid(params, KEYS.sessionPolicyId),
  };
}

export function useTertiaryDecisionContext(): [
  TertiaryDecisionContext,
  (next: TertiaryDecisionContext) => void,
] {
  const [params, setParams] = useSearchParams();
  const context = useMemo(() => parseDecisionContext(params), [params]);
  const update = useCallback(
    (next: TertiaryDecisionContext) => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          (Object.keys(KEYS) as (keyof typeof KEYS)[]).forEach((field) => {
            const value = next[field];
            if (value === null || value === '') out.delete(KEYS[field]);
            else out.set(KEYS[field], String(value));
          });
          return out;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  return [context, update];
}

/** Shared react-query options: no auto-refresh, no focus refetch (low data). */
export const TERTIARY_QUERY_OPTIONS = {
  staleTime: 60_000,
  refetchInterval: false as const,
  refetchOnWindowFocus: false,
  retry: false,
};

export const tertiaryKeys = {
  projection: (learnerId: string, cohortId: string) =>
    ['tertiary-attendance', 'projection', learnerId, cohortId] as const,
  history: (decisionId: string, cursor: string | null) =>
    ['tertiary-attendance', 'history', decisionId, cursor] as const,
  examEligibility: (examRef: string, learnerId: string, version: number | null, ruleId: string) =>
    ['tertiary-attendance', 'exam-eligibility', examRef, learnerId, version, ruleId] as const,
  latePolicy: (sessionPolicyId: string) =>
    ['tertiary-attendance', 'late-policy', sessionPolicyId] as const,
};
