import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Compare-and-set guard for grade mutations. update()/remove() write with a
 * `verified_at: null` filter so a concurrent publish can't be raced past; a
 * 0-row result means the grade was verified between the read and the write, so
 * the mutation is rejected (GRADE_LOCKED immutability). `verb` = 'modified' |
 * 'deleted'.
 */
export function assertGradeMutated(
  count: number,
  id: string,
  verb: string,
): void {
  if (count === 0) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      `Grade ${id} is verified and cannot be ${verb}`,
      { gradeId: id },
    );
  }
}
