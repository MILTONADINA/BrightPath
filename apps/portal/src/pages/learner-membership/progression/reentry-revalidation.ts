/**
 * Revalidation results of a re-entry (FR-016, BP-PROGRESSION-REENTER-AC-001). The server
 * revalidates identity, school, period, capacity and relationships and answers either the
 * new membership or one refusal code. This model turns that answer into one line per check
 * in words. Only what the server said is claimed: after a refusal, the refused check is
 * named and every other check is "not confirmed", never "passed".
 */
import type { ProgressionFailure } from '../progression-errors';
import { RELATIONSHIPS_NOT_COPIED_NOTICE } from '../progression-copy';

export type ReentryCheckKey = 'prior' | 'identity' | 'school' | 'period' | 'capacity' | 'single_membership' | 'decider' | 'relationships';
export type ReentryCheckStatus = 'passed' | 'refused' | 'not_confirmed' | 'not_copied';

export interface ReentryCheckView {
  key: ReentryCheckKey;
  label: string;
  status: ReentryCheckStatus;
  statusText: string;
  detail: string;
}

const CHECKS: { key: ReentryCheckKey; label: string; passed: string }[] = [
  { key: 'prior', label: 'Earlier membership', passed: 'Ended by withdrawal or graduation. It is referenced, not reopened or changed.' },
  { key: 'identity', label: 'Learner identity', passed: 'The learner record is current at this school.' },
  { key: 'school', label: 'School', passed: 'Taken from your signed-in school. It is never chosen on this screen.' },
  { key: 'period', label: 'Period and policy', passed: 'The policy version is the approved one in force on the start date.' },
  { key: 'capacity', label: 'Class or group capacity', passed: 'The class or group is published and has room.' },
  { key: 'single_membership', label: 'One current membership', passed: 'The learner had no other current membership.' },
  { key: 'decider', label: 'Conflict of interest', passed: 'No recorded conflict of interest for the person deciding.' },
  { key: 'relationships', label: 'Guardian, payer and pickup links', passed: RELATIONSHIPS_NOT_COPIED_NOTICE },
];

/** Refusal code to the check it belongs to. A code not listed refuses no named check. */
const CHECK_BY_CODE: Record<string, ReentryCheckKey> = {
  'PROGRESSION.REENTRY.PRIOR_INVALID': 'prior',
  'PROGRESSION.RESOURCE.NOT_FOUND': 'identity',
  'PROGRESSION.POLICY.MISSING': 'period',
  'PROGRESSION.POLICY.NOT_CURRENT': 'period',
  'PROGRESSION.PROGRAMME.UNAVAILABLE': 'period',
  'PROGRESSION.CAPACITY.EXCEEDED': 'capacity',
  'PROGRESSION.COHORT.UNAVAILABLE': 'capacity',
  'PROGRESSION.TRANSITION.CONFLICT': 'single_membership',
  'PROGRESSION.DECIDER.CONFLICT': 'decider',
};

/** All checks passed: the server created the new membership. */
export function reentryChecksPassed(): ReentryCheckView[] {
  return CHECKS.map((check) => ({
    key: check.key,
    label: check.label,
    status: check.key === 'relationships' ? 'not_copied' : 'passed',
    statusText: check.key === 'relationships' ? 'Not copied' : 'Passed',
    detail: check.passed,
  }));
}

/** The check a refusal names, or null when the refusal is not about one check. */
export function refusedReentryCheck(failure: ProgressionFailure): ReentryCheckKey | null {
  return failure.code ? CHECK_BY_CODE[failure.code] ?? null : null;
}

/** One refusal: the named check is refused with the server's reason sentence. */
export function reentryChecksRefused(failure: ProgressionFailure): ReentryCheckView[] {
  const refused = refusedReentryCheck(failure);
  return CHECKS.map((check) => {
    if (check.key === 'relationships') {
      return { key: check.key, label: check.label, status: 'not_copied', statusText: 'Not copied', detail: check.passed };
    }
    if (check.key === refused) {
      return { key: check.key, label: check.label, status: 'refused', statusText: 'Refused', detail: failure.detail };
    }
    return {
      key: check.key,
      label: check.label,
      status: 'not_confirmed',
      statusText: 'Not confirmed',
      detail: 'The server stopped at another check, so this one is not confirmed.',
    };
  });
}
