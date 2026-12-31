import type { Prisma } from '@prisma/client';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import {
  domainError,
  type AlumniOecActor,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import { ErrorCode } from '../common/errors/error-codes';

/** AO-7: re-read the grant after acquiring locks. The request guard and actor
 * resolver have both required this session's live provider proof already. */
export async function checkFundWrite(
  tx: Prisma.TransactionClient,
  actor: AlumniOecActor,
  capability: 'finance.fund.allocate' | 'finance.fund.correct',
) {
  if (
    !actor.capabilities.has(capability) ||
    !(await holdsCapability(
      actor.tenantId,
      actor.organizationId,
      capability,
      actor.userId,
      new Date(),
      tx,
      actor.secondFactorVerified === true,
    ))
  )
    throw Object.assign(domainError(ErrorCode.ALUMNI_CAPABILITY_MISSING), {
      provenNoEffect: true,
    });
}
