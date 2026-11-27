/**
 * Pure presentation rules for the grade review panel (FR-007, FR-008, FR-014).
 * These only decide which controls are SHOWN; the backend remains the
 * authority and re-checks every rule at commit.
 */
import type {
  GradeReviewPolicy,
  GradeReviewQueueItem,
  GradeReviewRecord,
} from '@/lib/api/academic-publication/grade-reviews';

export type ReviewStage = 'MODERATION' | 'APPROVAL';

/**
 * Stages the school's signed policy configures. With no signed policy there
 * is no stage at all (LB-07 product-safety default). Moderation appears only
 * when the policy explicitly has it; omitting it never approves anything.
 */
export function configuredStages(
  policy: GradeReviewPolicy | null | undefined,
): ReviewStage[] {
  if (!policy) return [];
  return policy.moderation_required === true
    ? ['MODERATION', 'APPROVAL']
    : ['APPROVAL'];
}

/** The one stage (if any) a version in this state is eligible for. */
export function eligibleStage(
  policy: GradeReviewPolicy | null | undefined,
  state: string,
): ReviewStage | null {
  const stages = configuredStages(policy);
  if (stages.length === 0) return null;
  if (stages.includes('MODERATION')) {
    if (state === 'SUBMITTED') return 'MODERATION';
    if (state === 'MODERATED') return 'APPROVAL';
    return null;
  }
  return state === 'SUBMITTED' ? 'APPROVAL' : null;
}

export function priorDecision(
  item: GradeReviewQueueItem,
  stage: ReviewStage,
): GradeReviewRecord | null {
  return item.reviews.find((r) => r.kind === stage) ?? null;
}

export interface SeparationOfDuties {
  blocked: boolean;
  reason: string | null;
}

/**
 * The preparer (through any role they hold) may not review their own grade.
 * Anything other than an explicit server `false` is treated as blocked.
 */
export function separationOfDuties(
  item: GradeReviewQueueItem,
  stage: ReviewStage,
): SeparationOfDuties {
  if (item.actor_is_preparer === false) return { blocked: false, reason: null };
  if (item.actor_is_preparer === true) {
    return {
      blocked: true,
      reason:
        stage === 'APPROVAL'
          ? 'You prepared or submitted this grade (under one of your roles), so you cannot approve or reject it. An independent authorised approver must decide.'
          : 'You prepared or submitted this grade (under one of your roles), so you cannot moderate it. An independent moderator must decide.',
    };
  }
  return {
    blocked: true,
    reason:
      'The separation-of-duties check is unavailable, so this decision is disabled.',
  };
}

const STATE_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  RETURNED: 'Revision requested',
  MODERATED: 'Moderated',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PUBLISHED: 'Published to authorised staff',
  WITHDRAWN: 'Withdrawn',
};

export function stateLabel(state: string): string {
  return STATE_LABELS[state] ?? `Unknown state (${state})`;
}

/** Every state other than PUBLISHED is pending and not published. */
export function isPendingNotPublished(state: string): boolean {
  return state !== 'PUBLISHED' && state !== 'WITHDRAWN';
}

const OUTCOME_LABELS: Record<string, string> = {
  CONFIRMED: 'Moderation confirmed',
  REVISION_REQUESTED: 'Revision requested',
  APPROVE: 'Approved',
  REJECT: 'Rejected',
};

export function outcomeLabel(outcome: string): string {
  return OUTCOME_LABELS[outcome] ?? outcome;
}
