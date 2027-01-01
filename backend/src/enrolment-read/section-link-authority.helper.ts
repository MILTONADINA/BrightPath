/**
 * Feature 96 FR-013: what a writer asks again inside its writing transaction.
 * The guards answered before the wait; a grant or a second factor that ended
 * meanwhile stores nothing.
 */
import { HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { lockPersonDuties } from '../auth/person-duty-lock.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';

/** The live second factor of exactly this session, read on the writing transaction. */
export async function assertFactorStillHeld(
  tx: Prisma.TransactionClient,
  actorId: string,
  sessionId: string | null,
): Promise<void> {
  if (await loadSessionElevation(tx, actorId, sessionId)) return;
  throw new StepUpRefusal(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'Verify your second factor before continuing.',
  );
}

/** The enrolment grant at the school and the second factor, both still held. */
export async function assertEnrolmentWriteAuthority(
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; actorId: string; sessionId: string | null },
  organizationId: string,
  what: string,
): Promise<void> {
  // A revocation or a new duty in flight commits before the grants are read.
  await lockPersonDuties(tx, actor.tenantId, actor.actorId);
  const scope = await enrolmentGrantScope(tx, actor.tenantId, actor.actorId);
  assertScopeCoversOrganization(scope, organizationId, what);
  await assertFactorStillHeld(tx, actor.actorId, actor.sessionId);
}

/**
 * Marks a refusal raised before the commit, so the replay store frees the key
 * and the same request can run once the cause is gone. Anything that is not a
 * refusal of ours keeps its unknown outcome.
 */
export function provenRolledBack(error: unknown): never {
  if (error instanceof HttpException)
    Object.assign(error, { provenNoEffect: true });
  throw error;
}
