import { ForbiddenException, HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { FINANCE_COLLECTION_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { ErrorCode } from '../common/errors/error-codes';

export type FeeDuty =
  'finance.fee.draft' | 'finance.fee.publish' | 'finance.invoice.issue';

export class FeeAuthorityLost extends ForbiddenException {
  constructor() {
    super({
      statusCode: 403,
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message:
        'Stopped: the current school fee grant and second factor are required.',
    });
  }
}

/** FR-019.l. Use READ COMMITTED: a snapshot taken while waiting for the
 * revoker's lock could still see yesterday's access grant. Never reuse the
 * request's grant list or mark a stopped, possibly partial run effect-free. */
export async function requireFeeWriteGrant(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string | null,
  actorId: string,
  duty: FeeDuty,
  starterId = actorId,
) {
  const capability = FINANCE_COLLECTION_LIST_A[duty];
  if (!organizationId || !capability || !starterId)
    throw new FeeAuthorityLost();
  try {
    await lockSchoolGrants(tx, tenantId, organizationId);
    for (const principalId of new Set([actorId, starterId])) {
      const grants = await schoolCapabilityGrants(tx, {
        tenantId,
        principalId,
        capabilities: [capability],
      });
      if (!grants.some((g) => g.organizationId === organizationId))
        throw new FeeAuthorityLost();
    }
    if (!sessionFactorProven(actorId)) throw new FeeAuthorityLost();
  } catch (error) {
    if (error instanceof FeeAuthorityLost) throw error;
    throw new FeeAuthorityLost();
  }
}

/** Mark only explicit pre-write refusals inside the callback. A failed
 * transaction/commit, failed insert or audit failure has no such proof. */
export async function feePrewrite<T>(
  work: (writing: () => void) => Promise<T>,
) {
  let started = false;
  try {
    return await work(() => {
      started = true;
    });
  } catch (error) {
    if (!started && error instanceof HttpException && error.getStatus() < 500) {
      Object.assign(error, { provenNoEffect: true });
    }
    throw error;
  }
}
