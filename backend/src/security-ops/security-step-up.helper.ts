/**
 * A fresh second factor of THIS session, read from the store. The request's
 * snapshot is not proof: a proof can run out while a lock is waited for, so a
 * writer calls this again inside its transaction.
 */
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type ElevationDb = Parameters<typeof loadSessionElevation>[0];

export function stepUpRequired(): DomainException {
  return Object.assign(
    new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify with your second factor to continue',
    ),
    // Nothing is written yet, so the same intent may be sent again.
    { provenNoEffect: true },
  );
}

export async function hasFreshFactor(
  db: ElevationDb,
  userId: string,
  sessionId: string | undefined,
): Promise<boolean> {
  return (await loadSessionElevation(db, userId, sessionId ?? null)) !== null;
}

export async function requireFreshFactor(
  db: ElevationDb,
  userId: string,
  sessionId: string | undefined,
): Promise<void> {
  if (!(await hasFreshFactor(db, userId, sessionId))) throw stepUpRequired();
}
