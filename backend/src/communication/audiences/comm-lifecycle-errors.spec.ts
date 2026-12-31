import { ForbiddenException, HttpException, Logger } from '@nestjs/common';
import { ErrorCode, ERROR_STATUS_MAP } from '../../common/errors/error-codes';
import { registryEntryFor } from '../../common/errors/error-contract.registry';
import {
  assertSecondPerson,
  DenyAllCommSchoolApprovers,
  requireNamedCommApprover,
} from './comm-approver.port';
import { commError, COMM_LIFECYCLE_CODES } from './comm-lifecycle-errors';

/** The legacy refusal text a screen receives, and the status it is thrown with. */
const REFUSALS: ReadonlyArray<readonly [string, number]> = [
  ['COMM_APPROVER_REQUIRED_INVITE_AND_NAME', 403],
  ['COMM_SELF_APPROVAL_REFUSED', 403],
  ['COMM_INTENT_REUSED', 409],
  ['COMM_VERSION_CONFLICT', 409],
  ['COMM_SCHOOL_NOT_AVAILABLE', 404],
  ['COMM_AUDIENCE_MEMBER_NOT_AVAILABLE', 422],
  ['COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE', 422],
  ['COMM_AUDIENCE_LOCALE_NOT_ACTIVATED', 422],
  ['COMM_AUDIENCE_NOT_IN_FORCE', 409],
  ['COMM_AUDIENCE_DRAFT_NOT_FOUND', 404],
  ['COMM_AUDIENCE_ALREADY_PUBLISHED', 409],
  ['COMM_QUIET_HOURS_INVALID', 422],
  ['COMM_QUIET_HOURS_DRAFT_NOT_FOUND', 404],
  ['COMM_QUIET_HOURS_ALREADY_SIGNED', 409],
  ['COMM_QUIET_HOURS_STALE_VERSION', 409],
];

const bodyOf = async (run: () => unknown) => {
  try {
    await run();
  } catch (error) {
    if (error instanceof HttpException) return error.getResponse();
    throw error;
  }
  throw new Error('nothing was refused');
};

describe('wave d: communication lifecycle refusals are registered', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());

  it('covers exactly the refusals of the two lifecycles', () => {
    expect(Object.keys(COMM_LIFECYCLE_CODES).sort()).toEqual(
      REFUSALS.map(([text]) => text).sort(),
    );
  });

  it.each(REFUSALS)(
    '%s carries a registered code with the status it is thrown with',
    (text, status) => {
      const { code, message } = commError(text);
      expect(message).toBe(text);
      expect(Object.values(ErrorCode)).toContain(code);
      expect(ERROR_STATUS_MAP[code]).toBe(status);
      expect(registryEntryFor(code)).toMatchObject({ code, status });
    },
  );

  it('refuses a text that has no registered code', () => {
    expect(() => commError('COMM_SOMETHING_ELSE')).toThrow(
      'unregistered communication refusal',
    );
  });

  it('the approval gates throw the code, not the text alone', async () => {
    await expect(
      bodyOf(() =>
        requireNamedCommApprover(
          new DenyAllCommSchoolApprovers(),
          'school',
          'communication.audience',
          'person',
        ),
      ),
    ).resolves.toEqual({
      code: ErrorCode.COMM_APPROVAL_APPROVER_REQUIRED,
      message: 'COMM_APPROVER_REQUIRED_INVITE_AND_NAME',
    });
    await expect(
      bodyOf(() => assertSecondPerson('person', 'person')),
    ).resolves.toMatchObject({
      code: ErrorCode.COMM_APPROVAL_SELF_REFUSED,
    });
    expect(() => assertSecondPerson('a', 'a')).toThrow(ForbiddenException);
  });
});
