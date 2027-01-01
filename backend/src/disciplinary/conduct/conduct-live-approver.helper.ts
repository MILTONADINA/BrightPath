import { ForbiddenException, HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { databaseNow } from '../../approver-grants/approver-grants-clock.helper';
import { nominations } from '../../approver-grants/approver-grants-read.helper';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import { ErrorCode } from '../../common/errors';

/** The actor of a conduct step, with the session its second factor is read on. */
export type ConductActor = PrincipalActor & { sessionId?: string | null };

/**
 * A refusal thrown inside the writing transaction leaves nothing behind (it
 * rolls back), so it says so and the client's intent key stays free.
 */
export async function provenNoEffectOnRefusal<T>(
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpException)
      Object.assign(error, { provenNoEffect: true as const });
    throw error;
  }
}

/**
 * The second factor of a nomination that requires one, read after the lock on
 * the writing transaction. The request's snapshot is not proof.
 */
export async function assertSecondFactor(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  nomination: { mfa_condition: string },
): Promise<void> {
  if (nomination.mfa_condition !== 'REQUIRED') return;
  const proof = await loadSessionElevation(
    tx,
    actor.principalId,
    actor.sessionId ?? null,
  );
  if (!proof)
    throw new ForbiddenException({
      code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
    });
}

/**
 * The actor's live nomination for a family at one school, taken under the
 * school lock of the writing transaction. A support session is refused.
 */
export async function requireLiveConductApprover(
  approver: Pick<NamedApproverService, 'requireNamedApprover'>,
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  organizationId: string,
  family: ApproverFamily,
) {
  if (actor.impersonated)
    throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
  await approver.requireNamedApprover(
    organizationId,
    family,
    actor.principalId,
    tx,
  );
  const at = await databaseNow(tx);
  const own = at
    ? await nominations(tx, {
        tenantId: actor.tenantId,
        organizationId,
        family,
        personId: actor.principalId,
        at,
      })
    : [];
  const nomination = own.find((row) => row.granted_by !== actor.principalId);
  if (!nomination)
    throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
  await assertSecondFactor(tx, actor, nomination);
  return nomination;
}
