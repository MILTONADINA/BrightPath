import { HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import {
  domainError,
  type AlumniOecActor,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Every fund refusal is raised before a write or rolls its transaction back, so
 * the request id is free for a repeat. A failure of another kind stays unmarked:
 * its outcome is not known.
 */
export async function freeOnRefusal<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException)
      Object.defineProperty(error, 'provenNoEffect', {
        value: true,
        enumerable: false,
        configurable: true,
      });
    throw error;
  }
}

/** One writer of a school's fund list at a time; the grant is read behind it. */
export async function lockFundCatalogue(
  tx: Prisma.TransactionClient,
  actor: AlumniOecActor,
) {
  const key = `restricted-funds:${actor.tenantId}:${actor.organizationId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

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
    throw domainError(ErrorCode.ALUMNI_CAPABILITY_MISSING);
}
