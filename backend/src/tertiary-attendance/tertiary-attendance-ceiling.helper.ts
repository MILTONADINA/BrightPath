import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

/**
 * Reads that decide something must be complete. Each takes one row more than
 * its ceiling and refuses when that row exists; none of them truncates.
 */
export const TERTIARY_SESSION_ROW_CEILING = 10_000;
export const TERTIARY_HISTORY_VERSION_CEILING = 1000;
export const TERTIARY_NFC_SESSION_BATCH_CEILING = 1000;

export function wholeOrRefuse<T>(rows: T[], ceiling: number): T[] {
  if (rows.length > ceiling)
    throw new DomainException(
      ErrorCode.VALIDATION_COLLECTION_TOO_LARGE,
      'Too many stored records to read completely',
    );
  return rows;
}
