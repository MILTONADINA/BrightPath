import { HttpException, HttpStatus } from '@nestjs/common';

/** What a screen prompts for when only a second, named person can go on. */
export const INVITE_APPROVER_STEP = 'INVITE_AND_NAME_APPROVER';

const REFUSALS = {
  'LEARNER_RECORD.AUTHORITY.NOT_GRANTED': [
    HttpStatus.FORBIDDEN,
    'This operation is not granted to the caller.',
  ],
  'LEARNER_RECORD.APPROVER.NOT_NAMED': [
    HttpStatus.FORBIDDEN,
    'The school has not named you to publish these records. Invite a person and name them as an approver.',
  ],
  'LEARNER_RECORD.PUBLISH.SELF': [
    HttpStatus.FORBIDDEN,
    'The person who drafted a record cannot publish it.',
  ],
  'LEARNER_RECORD.VERSION.STALE': [
    HttpStatus.CONFLICT,
    'A newer version of this record exists. Read it and try again.',
  ],
  'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED': [
    HttpStatus.CONFLICT,
    'This version is already published.',
  ],
  'LEARNER_RECORD.VERSION.NOTHING_TO_REVOKE': [
    HttpStatus.CONFLICT,
    'This record has no published statement to revoke.',
  ],
  'LEARNER_RECORD.INTENT.CONFLICT': [
    HttpStatus.CONFLICT,
    'This intent_id was already used for a different request.',
  ],
} as const;

export type LearnerRecordRefusalCode = keyof typeof REFUSALS;

/**
 * A refusal with a stable code, thrown before any effect. `provenNoEffect` lets
 * the global filter carry `details` (the approver prompt) to the client.
 */
export class LearnerRecordRefusal extends HttpException {
  readonly provenNoEffect = true;

  constructor(readonly code: LearnerRecordRefusalCode) {
    const [status, message] = REFUSALS[code];
    const needsApprover =
      code === 'LEARNER_RECORD.APPROVER.NOT_NAMED' ||
      code === 'LEARNER_RECORD.PUBLISH.SELF';
    super(
      {
        code,
        message,
        ...(needsApprover
          ? { details: { next_step: INVITE_APPROVER_STEP } }
          : {}),
      },
      status,
    );
  }
}
