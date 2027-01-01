import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { ConductActor } from './conduct-live-approver.helper';

export const POLICY_PUBLISH = 'conduct.policy.publish';

/**
 * The live grant and its second factor, read after the school's grant lock on
 * the writing transaction. The admission the request passed is not proof.
 */
export async function requireLivePolicyPublisher(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
): Promise<void> {
  await lockSchoolGrants(tx, actor.tenantId, school);
  const proof = await loadSessionElevation(
    tx,
    actor.principalId,
    actor.sessionId ?? null,
  );
  const held = await holdsCapability(
    actor.tenantId,
    school,
    POLICY_PUBLISH,
    actor.principalId,
    new Date(),
    tx,
    proof !== null,
  );
  if (!held) throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
}
