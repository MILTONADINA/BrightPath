import { ConflictException, type Logger } from '@nestjs/common';
import { isApproverNomination } from '../approver-grants/approver-grants-ending.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { type GrantRecord } from './principal-grant.store';

/**
 * A school-named nomination is ended only by withdrawing it (FEATURE-30
 * FR-025). It is never inside a delegation ceiling, so the ceiling refusal is
 * where an actor who may see it arrives: answer what to do instead. Outside
 * the actor's scope the non-disclosing refusal is left as it is.
 */
export async function refusingNominations(
  authorize: () => Promise<GrantRecord>,
  load: () => Promise<GrantRecord | null>,
  logger: Pick<Logger, 'warn'>,
): Promise<GrantRecord> {
  try {
    return await authorize();
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED &&
      isApproverNomination((await load())?.operations ?? [])
    ) {
      logger.warn('grant transition denied: approver nomination');
      throw new ConflictException({
        code: 'APPROVER_NOMINATION_WITHDRAW_ONLY',
        message: 'An approver nomination is ended by withdrawing it',
      });
    }
    throw error;
  }
}
