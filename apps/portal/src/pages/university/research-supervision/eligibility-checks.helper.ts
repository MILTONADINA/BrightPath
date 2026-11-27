/**
 * Eligibility checklist for the assignment dialog (FR-004 / FR-018 / US-77.2).
 * The backend decides every check atomically at assignment; this helper only
 * projects its answer (a success, or one refusal code) onto named checks so the
 * dialog can show which check refused, in words. Before an attempt every check
 * is "not checked yet": the portal never pre-judges eligibility or capacity.
 */
import type { ResearchApiError } from './research-error.helper';

export type EligibilityCheckId = 'rule' | 'version' | 'qualification' | 'conflict' | 'capacity';
export type EligibilityOutcome = 'not_checked' | 'passed' | 'failed' | 'not_reached';

export interface EligibilityCheckRow {
  id: EligibilityCheckId;
  label: string;
  outcome: EligibilityOutcome;
  explanation: string;
}

const ORDER: { id: EligibilityCheckId; label: string }[] = [
  { id: 'version', label: 'Bound to the current proposal version with a reason' },
  { id: 'rule', label: 'Programme supervision rule in force' },
  { id: 'qualification', label: 'Supervisor holds a current qualification' },
  { id: 'conflict', label: 'No declared or detected conflict of interest' },
  { id: 'capacity', label: 'Supervisor is within their versioned capacity' },
];

const FAILED_CHECK: Record<string, EligibilityCheckId> = {
  'RESEARCH.VERSION.CONFLICT': 'version',
  'RESEARCH.REVIEW.REASON_REQUIRED': 'version',
  'RESEARCH.RULE.NOT_CONFIGURED': 'rule',
  'RESEARCH.SUPERVISOR.NOT_ELIGIBLE': 'qualification',
  'RESEARCH.CONFLICT.OF_INTEREST': 'conflict',
  'RESEARCH.CAPACITY.EXCEEDED': 'capacity',
};

const OUTCOME_TEXT: Record<EligibilityOutcome, string> = {
  not_checked: 'Not checked yet. The backend checks this when you assign.',
  passed: 'Passed.',
  failed: 'Refused.',
  not_reached: 'Not reached, because an earlier check refused.',
};

export type AssignmentResult = { kind: 'none' } | { kind: 'assigned' } | { kind: 'refused'; error: ResearchApiError };

export function eligibilityRows(result: AssignmentResult): EligibilityCheckRow[] {
  if (result.kind === 'none') return ORDER.map((row) => ({ ...row, outcome: 'not_checked', explanation: OUTCOME_TEXT.not_checked }));
  if (result.kind === 'assigned') return ORDER.map((row) => ({ ...row, outcome: 'passed', explanation: OUTCOME_TEXT.passed }));
  const failed = result.error.code ? FAILED_CHECK[result.error.code] : undefined;
  if (!failed) return ORDER.map((row) => ({ ...row, outcome: 'not_checked', explanation: OUTCOME_TEXT.not_checked }));
  const failedIndex = ORDER.findIndex((row) => row.id === failed);
  // The backend evaluates in an order it does not publish, so checks other than
  // the refused one are reported as not reached rather than as passed.
  return ORDER.map((row, index) => {
    if (index === failedIndex) return { ...row, outcome: 'failed', explanation: OUTCOME_TEXT.failed };
    return { ...row, outcome: 'not_reached', explanation: 'Not confirmed: the assignment stopped at another check.' };
  });
}
