import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { refuse, type QueueActor } from './actor';
import { MOVE_CAPABILITY } from './steps';

/**
 * The live grant and the session's second factor, read with the caller's own
 * client. Inside the writing transaction this is the read after the lock.
 */
export async function requireMover(
  tx: Prisma.TransactionClient,
  actor: QueueActor,
): Promise<void> {
  const proof = await loadSessionAssurance(tx, actor.actorId, actor.sessionId);
  if (!proof.elevation)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor before saving this school record.',
    );
  const held = await holdsCapability(
    actor.tenantId,
    actor.organizationId,
    MOVE_CAPABILITY,
    actor.actorId,
    new Date(),
    tx,
    true,
  );
  if (!held) throw refuse('You may not move transcript requests.');
}
