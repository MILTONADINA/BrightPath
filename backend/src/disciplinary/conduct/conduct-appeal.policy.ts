import { ConductGateError } from './conduct-errors';

/**
 * FR-013 / US-60.6 (BP-BLUEPRINT-0743-APPEAL-001). An appeal is timely within
 * the policy's window (or a recorded exception), decided by an unconflicted
 * current reviewer, and an overturn supersedes the finding while retaining its
 * history. The learner projection shows the correction.
 */
export interface AppealReviewer {
  id: string;
  /** A current conflict-register check exists for this reviewer and case. */
  conflictChecked: boolean;
  /** The latest recorded check declares a conflict. Only meaningful when checked. */
  conflicted: boolean;
  current: boolean;
  decidedFirstInstance: boolean;
  /** The reviewer is the same actor as the appellant or a participant. */
  participatedInCase: boolean;
}

export function assertAppealTimely(input: {
  findingDecidedAt: string;
  appealFiledAt: string;
  windowDays: number;
  deadlineExceptionId?: string | null;
}): void {
  const hasException =
    typeof input.deadlineExceptionId === 'string' &&
    input.deadlineExceptionId.trim() !== '';
  if (hasException) return;
  const windowEnd =
    Date.parse(input.findingDecidedAt) + input.windowDays * 86_400_000;
  if (Date.parse(input.appealFiledAt) > windowEnd) {
    throw new ConductGateError(
      'APPEAL_OUT_OF_WINDOW',
      'The appeal was filed after the policy window',
    );
  }
}

export function assertReviewerEligible(reviewer: AppealReviewer): void {
  // FR-009 / FR-013: no recorded check means the conflict status is unknown,
  // so the reviewer is refused rather than treated as unconflicted.
  if (!reviewer.conflictChecked) {
    throw new ConductGateError(
      'CONFLICT_UNDECLARED',
      'The appeal reviewer has no recorded conflict check for this case',
    );
  }
  if (
    reviewer.conflicted ||
    !reviewer.current ||
    reviewer.decidedFirstInstance ||
    reviewer.participatedInCase
  ) {
    throw new ConductGateError(
      'REVIEWER_CONFLICT',
      'The appeal reviewer must be unconflicted, current and independent',
    );
  }
}

/** An unavailable channel is allowed only through an approved exception. */
export function assertAppealChannelAvailable(input: {
  channelAvailable: boolean;
  accessibilityOrOutageExceptionId?: string | null;
}): void {
  if (input.channelAvailable) return;
  const hasException =
    typeof input.accessibilityOrOutageExceptionId === 'string' &&
    input.accessibilityOrOutageExceptionId.trim() !== '';
  if (!hasException) {
    throw new ConductGateError(
      'CHANNEL_UNAVAILABLE',
      'The appeal channel is unavailable and no exception is approved',
    );
  }
}

export interface AppealDecision {
  id: string;
  findingId: string;
  outcome: 'upheld' | 'overturned';
  reasons: string;
  decidedAt: string;
  reviewerId: string;
}

export interface LearnerProjection {
  findingStatus: 'substantiated' | 'overturned';
  correctedByAppealId: string | null;
  /** Earlier decisions stay in the lawful history; they are never deleted. */
  historyDecisionIds: string[];
}

/**
 * Project the learner view after an appeal. The corrected status reflects an
 * overturn, and the original decision id stays in history.
 */
export function projectAfterAppeal(
  originalFindingId: string,
  originalStatus: 'substantiated' | 'overturned',
  appeal: AppealDecision | null,
): LearnerProjection {
  if (appeal === null || appeal.outcome === 'upheld') {
    return {
      findingStatus: originalStatus,
      correctedByAppealId: null,
      historyDecisionIds: [originalFindingId],
    };
  }
  if (appeal.reasons.trim() === '') {
    throw new ConductGateError(
      'REASONS_MISSING',
      'An appeal decision needs reasons',
    );
  }
  return {
    findingStatus: 'overturned',
    correctedByAppealId: appeal.id,
    historyDecisionIds: [originalFindingId, appeal.id],
  };
}
