import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './outbox/comm-capability-grants';

/**
 * features/feature-09 FR-024.e. Blocking, reporting and one's own preferences
 * need only being able to message: the stored `communication.message.send` of
 * the school the session acts in. Nothing here is read from the request body.
 */
export const COMM_PARTICIPANT_CAPABILITY = 'communication.message.send';

export interface CommParticipant {
  /** The session's acting school; null refuses. */
  schoolId: string | null;
  sessionId: string | null;
}

export const NO_PARTICIPANT_SCHOOL: CommParticipant = {
  schoolId: null,
  sessionId: null,
};

/** The acting school and session of this request; a support session has none. */
export async function commParticipantOf(
  school: ActingSchoolCapabilities,
  request: object,
): Promise<CommParticipant> {
  const schoolId = await school.requestSchoolId();
  if (!schoolId) return NO_PARTICIPANT_SCHOOL;
  return { schoolId, sessionId: requireRequestSnapshot(request).sessionId };
}

/** Asked before a write; a refusal wrote nothing and releases the key. */
export function requireCommParticipant(
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  caller: CommParticipant,
  within?: Prisma.TransactionClient,
): Promise<void> {
  return beforeWrite(() =>
    requireCommCapability(
      grants,
      {
        tenantId,
        organizationId: caller.schoolId,
        actorId,
        capability: COMM_PARTICIPANT_CAPABILITY,
        sessionId: caller.sessionId,
      },
      within,
    ),
  );
}

/**
 * The first step of the writing transaction: one person's participant writes
 * take one lock, then the live grant and the session proof are read on it.
 */
export async function admitCommWrite(
  tx: Prisma.TransactionClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  caller: CommParticipant,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`comm-participant:${tenantId}:${actorId}`}, 0))`;
  await requireCommParticipant(grants, tenantId, actorId, caller, tx);
}

/** A stored answer passes the same live question before it is repeated. */
export async function assertReplayingParticipant(
  prisma: PrismaService,
  grants: CommCapabilityGrantSource,
  request: { user?: { sub?: string | null; tenant_id?: string | null } },
): Promise<void> {
  const tenantId = request.user?.tenant_id;
  const actorId = request.user?.sub;
  if (!tenantId || !actorId) throw new ForbiddenException();
  const caller = await commParticipantOf(
    new ActingSchoolCapabilities(prisma, request),
    request,
  );
  await prisma.$transaction((tx) =>
    requireCommParticipant(grants, tenantId, actorId, caller, tx),
  );
}
