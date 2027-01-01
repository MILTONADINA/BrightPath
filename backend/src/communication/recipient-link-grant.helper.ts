import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';

/**
 * features/feature-09 FR-015: after the lock, in the writing or replaying
 * transaction, the live dispatch grant of the learner's school and the session's
 * second factor are read again. The request's snapshot is not proof.
 */
export interface LinkActor {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
}

export async function assertDispatchGrantNow(
  tx: Prisma.TransactionClient,
  actor: LinkActor,
  learnerId: string,
): Promise<void> {
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM public.students
      WHERE id = ${learnerId}::uuid AND tenant_id = ${actor.tenantId}::uuid
      FOR UPDATE`,
  );
  const learner = await tx.students.findFirst({
    where: { id: learnerId, tenant_id: actor.tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  const assurance = await loadSessionAssurance(
    tx,
    actor.actorId,
    actor.sessionId,
  );
  const held =
    !!learner?.organization_id &&
    (await holdsCapability(
      actor.tenantId,
      learner.organization_id,
      'communication.dispatch',
      actor.actorId,
      new Date(),
      tx,
      assurance.elevation !== null,
    ));
  if (!held) {
    throw new ForbiddenException('Recipient relationship authority is missing');
  }
}
