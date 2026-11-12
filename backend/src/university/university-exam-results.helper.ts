import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

/** FR-017 approval rules. Pure: the service supplies the stored rows. */

export interface GradingPolicyRule {
  moderation_required: boolean;
  board_approval_required: boolean;
  separation_required: boolean;
}

export type ApprovalKind = 'moderation' | 'board';

/** Refuses when no institution policy version is configured (no default). */
export function assertPolicyConfigured(
  policy: GradingPolicyRule | null,
): asserts policy is GradingPolicyRule {
  if (!policy) {
    throw new DomainException(
      ErrorCode.POLICY_MISSING,
      'No grading policy is configured for this tenant; results are refused until one is set',
    );
  }
}

/**
 * Separation of duties: a grader never approves their own mark; when the policy
 * requires separation, the board approver may not be the moderator either.
 */
export function assertApprovalSeparation(args: {
  kind: ApprovalKind;
  actorUserId: string;
  graderUserId: string;
  moderatorUserId: string | null;
  policy: GradingPolicyRule;
}): void {
  const { kind, actorUserId, graderUserId, moderatorUserId, policy } = args;
  const conflicted =
    actorUserId === graderUserId ||
    (kind === 'board' &&
      policy.separation_required &&
      moderatorUserId !== null &&
      actorUserId === moderatorUserId);
  if (conflicted) {
    throw new DomainException(
      ErrorCode.AUTH_ROLE_INSUFFICIENT,
      'Separation of duties refuses this approval',
    );
  }
}

/** A publication needs every approval the policy requires, in order. */
export function assertPublishable(args: {
  policy: GradingPolicyRule;
  hasModeration: boolean;
  hasBoard: boolean;
}): void {
  const { policy, hasModeration, hasBoard } = args;
  if (policy.moderation_required && !hasModeration) {
    throw new DomainException(
      ErrorCode.STATE_CONFLICT,
      'NOT_MODERATED: an unmoderated mark does not publish',
    );
  }
  if (policy.board_approval_required && !hasBoard) {
    throw new DomainException(
      ErrorCode.STATE_CONFLICT,
      'Board approval is missing; the result does not publish',
    );
  }
}

/** Normalises a validated mark string to two decimal places (DB column numeric(5,2)). */
export function normaliseMark(raw: string): string {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Mark must be between 0 and 100',
    );
  }
  return value.toFixed(2);
}
