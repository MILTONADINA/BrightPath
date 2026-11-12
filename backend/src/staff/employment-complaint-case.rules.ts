import { UnprocessableEntityException } from '@nestjs/common';

/**
 * Distinct protected case states of one complaint (feature-16 FR-010, FR-021). Each
 * state is reached by exactly one event, by one actor, in one request. A state may
 * only follow the state named here; nothing skips ahead.
 */
export const EMPLOYMENT_CASE_EVENT_KINDS = [
  'routed',
  'investigation_opened',
  'decision_recorded',
  'appeal_opened',
] as const;
export type EmploymentCaseEventKind =
  (typeof EMPLOYMENT_CASE_EVENT_KINDS)[number];

/** The state a complaint must be in before each event may be recorded. */
const REQUIRED_PRIOR_STATE: Record<
  EmploymentCaseEventKind,
  'received' | EmploymentCaseEventKind
> = {
  routed: 'received',
  investigation_opened: 'routed',
  decision_recorded: 'investigation_opened',
  appeal_opened: 'decision_recorded',
};

/**
 * Confidentiality limits and retaliation protections stated to every restricted
 * reviewer and returned with the routing decision (FR-010). Fixed text, versioned
 * with the code; no per-school value is invented here.
 */
export const EMPLOYMENT_CASE_NOTICES = {
  confidentiality:
    'Information is shared only with people who need it to handle this case. Confidentiality cannot be absolute where a safety or legal duty requires disclosure.',
  retaliation:
    'Retaliation against anyone who raises a concern or takes part in this case is prohibited and must be reported.',
} as const;

/** Current case state derived from the recorded events (received when none). */
export function currentCaseState(
  recorded: ReadonlyArray<{ event_kind: string }>,
): 'received' | EmploymentCaseEventKind {
  let state: 'received' | EmploymentCaseEventKind = 'received';
  for (const kind of EMPLOYMENT_CASE_EVENT_KINDS) {
    if (recorded.some((event) => event.event_kind === kind)) state = kind;
  }
  return state;
}

/** Refuse an event that is not the next state for this complaint (FR-021). */
export function assertCaseTransition(
  current: 'received' | EmploymentCaseEventKind,
  next: EmploymentCaseEventKind,
): void {
  if (REQUIRED_PRIOR_STATE[next] !== current) {
    throw new UnprocessableEntityException({
      code: 'CASE_STATE_INVALID',
      message: `This case is in state '${current}' and cannot move to '${next}'`,
    });
  }
}

/**
 * Effect-time conflict check (FR-010, FR-020): a restricted reviewer may not be the
 * complainant who filed the case. Role labels never make this pass.
 */
export function assertReviewerNotComplainant(
  reviewerStaffId: string,
  complainantStaffId: string,
): void {
  if (reviewerStaffId === complainantStaffId) {
    throw new UnprocessableEntityException({
      code: 'REVIEWER_CONFLICTED',
      message: 'The complainant cannot review their own case',
    });
  }
}
