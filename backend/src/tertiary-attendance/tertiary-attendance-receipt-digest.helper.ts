import { createHmac, hkdfSync } from 'node:crypto';
import { validatedSecret } from '../config/validated-secrets';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const SALT = 'brightpath/purpose-keys/salt/v1';
/** Its own HKDF label: this key MACs attendance receipts and nothing else. */
const INFO = 'brightpath/digest/ATTENDANCE_RECEIPT/v1';

/**
 * FR-007: a replay receipt for free text keeps only this keyed one-way digest
 * (short notes are guessable under a plain hash). The key is derived from the
 * configured ENCRYPTION_KEY root and never stored; without it the write is
 * refused.
 */
export function attendanceReceiptDigest(canonicalContent: string): string {
  let root: string;
  try {
    root = validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      'Tertiary course attendance is not enabled: no receipt key is configured',
    );
  }
  const key = Buffer.from(hkdfSync('sha256', root, SALT, INFO, 32));
  return createHmac('sha256', key)
    .update(canonicalContent, 'utf8')
    .digest('hex');
}
