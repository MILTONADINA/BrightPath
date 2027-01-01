import { HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { COUNTRY_PROFILE_CAPABILITIES } from '../common/capabilities/country-profiles.capabilities';
import { DomainException, ErrorCode } from '../common/errors';

/**
 * Feature 11: the publisher's duty, operator grant and second factor read again
 * under the version's lock. The request's snapshot is not proof after a wait.
 * The read-only question: the request's guard has recorded the roster order,
 * and this transaction may not open another to record it again.
 */
export async function assertStillPublisher(
  sources: Pick<AuthoritySourceResolver, 'holdsAsOperator'>,
  tx: Prisma.TransactionClient,
  actorId: string,
  sessionId: string | null,
): Promise<void> {
  const held = await sources.holdsAsOperator(
    actorId,
    COUNTRY_PROFILE_CAPABILITIES.CATALOGUE_PUBLISH,
    tx,
  );
  if (!held) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_CAPABILITY_REQUIRED,
      'You do not have permission to do this.',
    );
  }
  if (!(await loadSessionElevation(tx, actorId, sessionId))) {
    throw new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'A second factor is required for this action',
    );
  }
}

/** Every refusal of this write is raised before its commit: the key is freed. */
export async function releasedWhenRefused<T>(
  write: () => Promise<T>,
): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof HttpException) {
      Object.assign(error, { provenNoEffect: true });
    }
    throw error;
  }
}
