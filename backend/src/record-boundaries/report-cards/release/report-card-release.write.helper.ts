/**
 * Feature 31 US-31.8: the lock of one run, the live grant read after it, and
 * what a write answers.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { loadSessionElevation } from '../../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../../auth/role-grants/school-capability-holding.helper';
import { withNaturalKeyLock } from '../../../common/natural-key-lock.helper';
import {
  REPORT_CARD_RELEASE_CAPABILITY,
  type ReleaseAccess,
} from './report-card-release.guard';
import type { RunScope } from './report-card-release.recipients';

export const stale = () =>
  new ConflictException({ code: 'REPORT_CARD_RELEASE_STALE_OR_REUSED' });

export const view = (row: {
  id: string;
  state: string;
  version: string;
  released_at: Date | null;
}) => ({
  id: row.id,
  state: row.state,
  version: row.version,
  released_at: row.released_at?.toISOString() ?? null,
});

export function lockedRun<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  scope: RunScope,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withNaturalKeyLock(
    prisma,
    'report-card-release',
    [scope.tenantId, scope.organizationId, scope.termId, scope.classSectionId],
    work,
  );
}

/** The grant and the session's second factor, read again in the writing tx. */
export async function requireLive(
  tx: Prisma.TransactionClient,
  access: ReleaseAccess,
  organizationId: string,
): Promise<void> {
  const proof = await loadSessionElevation(
    tx,
    access.actorId,
    access.sessionId,
  );
  const held = await holdsCapability(
    access.tenantId,
    organizationId,
    REPORT_CARD_RELEASE_CAPABILITY,
    access.actorId,
    new Date(),
    tx,
    proof !== null,
  );
  if (!held) throw new ForbiddenException({ code: 'OPERATION.NOT_PERMITTED' });
}
