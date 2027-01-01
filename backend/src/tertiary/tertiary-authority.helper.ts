import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
) {
  await lockSchoolGrants(tx, ctx.tenantId, ctx.organizationId);
  const held = await holdsCapability(
    ctx.tenantId,
    ctx.organizationId,
    capability,
    ctx.actorId,
    new Date(),
    tx,
    ctx.secondFactorVerified,
  );
  if (!held)
    throw beforeEffect(new ForbiddenException('School duty not granted.'));
}
