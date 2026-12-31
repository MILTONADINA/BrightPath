import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { commError } from './comm-lifecycle-errors';

export const COMM_INTENT_REUSED = 'COMM_INTENT_REUSED';
export const COMM_VERSION_CONFLICT = 'COMM_VERSION_CONFLICT';
export const COMM_SCHOOL_NOT_AVAILABLE = 'COMM_SCHOOL_NOT_AVAILABLE';

export interface CommLifecycleActor {
  tenantId: string;
  actorId: string;
  /** This session proved a second factor; absent reads as not proved. */
  secondFactorVerified?: boolean;
}

/** From the request's authorization snapshot; missing or foreign is false. */
function secondFactorProven(req: object, actorId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === actorId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** An impersonation session can neither draft, approve nor read these records. */
export function commLifecycleActor(
  req: AuthenticatedRequest,
): CommLifecycleActor {
  if (req.user?.actorSub || req.user?.impersonationSessionId) {
    throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  }
  const actorId = requireActorId(req.user?.sub);
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId,
    secondFactorVerified: secondFactorProven(req, actorId),
  };
}

/** The school must be one of the caller's tenant. */
export async function requireCommSchool(
  db: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const school = await db.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school)
    throw new NotFoundException(commError(COMM_SCHOOL_NOT_AVAILABLE));
}

/** The module's existing capability, held for this school. Role names grant nothing. */
export async function requireCommAuthor(
  grants: CommCapabilityGrantSource,
  actor: CommLifecycleActor,
  organizationId: string,
): Promise<void> {
  await requireCommCapability(grants, {
    actorId: actor.actorId,
    tenantId: actor.tenantId,
    organizationId,
    capability: 'communication.dispatch',
    secondFactorVerified: actor.secondFactorVerified === true,
  });
}

/** Two writers raced for one version, intent or successor: the loser is told so. */
export async function refuseRacedWrite<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(commError(COMM_VERSION_CONFLICT));
    }
    throw error;
  }
}
