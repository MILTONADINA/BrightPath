import { ConflictException, Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { registryEntryFor } from '../common/errors/error-contract.registry';
import { filterException } from '../common/filters/error-envelope.fixture';

/**
 * feature-30 FR-039: the refusal a generic grant route gives for a nomination
 * is a registered code, so a client knows what to do with it.
 */
describe('APPROVER_NOMINATION_WITHDRAW_ONLY (FR-039)', () => {
  const code = 'APPROVER_NOMINATION_WITHDRAW_ONLY';
  const message = 'An approver nomination is ended by withdrawing it';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('reaches the client as a registered conflict with its wording', () => {
    const answer = filterException(new ConflictException({ code, message }));
    expect(answer.status).toBe(409);
    expect(answer.body.error).toMatchObject({
      code,
      message,
      // An unregistered code goes out as error.unregistered, never retried.
      message_key: 'error.sync.conflict',
      retryability: 'after_user_action',
    });
  });

  it('is bound to the registered conflict class without a new name', () => {
    expect(registryEntryFor(code)?.code).toBe(ErrorCode.SYNC_CONFLICT);
  });
});
