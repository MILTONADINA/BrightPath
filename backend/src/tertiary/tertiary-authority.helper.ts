import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { TertiaryCtx } from './tertiary-scope.helper';

/** Only wrap a known refusal before the transaction's first write. */
export function beforeEffect<T extends Error>(error: T) {
  return Object.assign(error, { provenNoEffect: true as const });
}

/** Use the same school lock as grant revocation. Read the clock after waiting. */
export async function requireTertiaryDuty(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  capability: string,
  /** The write asks for the second factor even where the duty does not. */
  stepUp = false,
) {
  await lockSchoolGrants(tx, ctx.tenantId, ctx.organizationId);
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>(
    Prisma.sql`SELECT clock_timestamp() AS now`,
  );
  const { elevation } = await loadSessionAssurance(
    tx,
    ctx.actorId,
    ctx.sessionId ?? null,
  );
  const held = await holdsCapability(
    ctx.tenantId,
    ctx.organizationId,
    capability,
    ctx.actorId,
    now,
    tx,
    elevation !== null,
  ).catch((error: unknown) => {
    if (error instanceof DomainException) throw beforeEffect(error);
    throw error;
  });
  if (!held)
    throw beforeEffect(new ForbiddenException('School duty not granted.'));
  if (stepUp && (elevation === null || !ctx.secondFactorVerified))
    throw beforeEffect(
      new DomainException(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your second factor to continue.',
      ),
    );
}
