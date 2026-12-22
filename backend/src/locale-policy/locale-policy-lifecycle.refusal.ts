import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Refusals of the record lifecycles (features/feature-24-locale-policy.md,
 * LC-001..LC-006). The codes are string literals until the shared error
 * registry's owner adds them; each is raised before commit, so nothing is
 * written (proven no effect).
 */
const REFUSALS = {
  'LOCALE.APPROVER.NOT_NAMED': [
    HttpStatus.FORBIDDEN,
    'The school has not named you to publish this. Invite and name an approver.',
  ],
  'LOCALE.APPROVER.SELF': [
    HttpStatus.FORBIDDEN,
    'Someone else must publish your draft. Invite and name an approver.',
  ],
  'LOCALE.HOLD.LIFT_BY_PLACER': [
    HttpStatus.FORBIDDEN,
    'A different person than the one who placed this hold must lift it.',
  ],
  'LOCALE.HOLD.SELF_SUBJECT': [
    HttpStatus.FORBIDDEN,
    'You cannot act on a legal hold about yourself.',
  ],
  'LOCALE.HOLD.ACTIVE': [
    HttpStatus.CONFLICT,
    'A legal hold is in force, so this deletion cannot be requested now.',
  ],
  'LOCALE.HOLD.NOT_ACTIVE': [
    HttpStatus.CONFLICT,
    'This hold is no longer in force.',
  ],
  'LOCALE.CONTROL.NOT_AUTHORIZED': [
    HttpStatus.FORBIDDEN,
    'You do not hold the authority for this record.',
  ],
  'LOCALE.CONTROL.SAME_OPERATOR': [
    HttpStatus.FORBIDDEN,
    'A different operator must approve your draft.',
  ],
  'LOCALE.LIFECYCLE.ALREADY_PUBLISHED': [
    HttpStatus.CONFLICT,
    'This draft was already published.',
  ],
  'LOCALE.LIFECYCLE.STALE_BASE': [
    HttpStatus.CONFLICT,
    'This draft does not replace the current version. Reload and draft again.',
  ],
  'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER': [
    HttpStatus.UNPROCESSABLE_ENTITY,
    'The new version must take effect after the one it replaces.',
  ],
  'LOCALE.LIFECYCLE.VERSION_EXISTS': [
    HttpStatus.CONFLICT,
    'This version is already published.',
  ],
} as const satisfies Record<string, readonly [HttpStatus, string]>;

export type LifecycleCode = keyof typeof REFUSALS;

export class LifecycleRefusalException extends HttpException {
  readonly provenNoEffect = true as const;

  constructor(
    readonly code: LifecycleCode,
    details?: Record<string, string>,
  ) {
    const [status, message] = REFUSALS[code];
    super({ code, message, ...(details && { details }) }, status);
  }
}

/** LC-003: what a screen needs to prompt the school to name an approver. */
export const INVITE_APPROVER = {
  next_step: 'invite_and_name_approver',
} as const;
