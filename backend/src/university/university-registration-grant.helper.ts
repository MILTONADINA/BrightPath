/**
 * J071 / feature 88 FR-003 and FR-005 (PROVISIONAL, OQ-SCREENS-88-1): a course
 * registration is evaluated and submitted only by a holder of the named grant
 * TERTIARY_REGISTRATION_SUBMIT at the offerings' school. No role label admits.
 * The grant AND the session's second factor are read on the caller's
 * transaction, so what held at the door but ran out during a lock wait refuses.
 * The learner's own path stays excluded (LB-08).
 */
import { ForbiddenException, Injectable } from '@nestjs/common';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { PrismaService } from '../prisma/prisma.service';

export const REGISTRATION_SUBMIT_CAPABILITY = 'TERTIARY_REGISTRATION_SUBMIT';

export interface RegistrationActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly sessionId?: string | null;
  readonly impersonated?: boolean;
}

export type RegistrationGrantClient = CapabilityHoldingClient &
  Pick<PrismaService, '$queryRaw'>;

const refusal = () =>
  new ForbiddenException({
    code: 'TERTIARY.REGISTRATION.CAPABILITY_REQUIRED',
    message: 'The course registration grant is not held at this school',
  });

@Injectable()
export class UniversityRegistrationGrantGate {
  async require(
    db: RegistrationGrantClient,
    actor: RegistrationActor,
    organizationId: string,
  ): Promise<void> {
    if (actor.impersonated) throw refusal();
    const elevation = await loadSessionElevation(
      db,
      actor.userId,
      actor.sessionId ?? null,
    );
    const held = await holdsCapability(
      actor.tenantId,
      organizationId,
      REGISTRATION_SUBMIT_CAPABILITY,
      actor.userId,
      new Date(),
      db,
      elevation !== null,
    );
    if (!held) throw refusal();
  }
}

/** LB-08: the learner's own path is excluded, also for a grant holder. */
export async function refuseOwnRegistration(
  db: Pick<PrismaService, 'students'>,
  actor: RegistrationActor,
  studentId: string,
): Promise<void> {
  const own = await db.students.findFirst({
    where: {
      id: studentId,
      tenant_id: actor.tenantId,
      profile_id: actor.userId,
    },
    select: { id: true },
  });
  if (!own) return;
  throw new ForbiddenException({
    code: 'TERTIARY.REGISTRATION.OWN_RECORD_REFUSED',
    message: 'Nobody submits their own course registration',
  });
}

/**
 * INV-CONC-002: a stored submit answer is returned only to the person who
 * committed it, while that person still holds the grant and the factor.
 */
export const tertiaryRegistrationReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  request,
) => {
  const user = (request as unknown as RoleScopedRequest).user;
  const body = cached as {
    aggregate_id?: string;
    data?: { aggregate_id?: string };
  };
  const id = body.data?.aggregate_id ?? body.aggregate_id;
  if (!tenantId || !user?.sub || !id) throw refusal();
  const aggregate = await prisma.tertiary_registration_aggregates.findFirst({
    where: { id, tenant_id: tenantId, created_by: user.sub },
    select: { organization_id: true },
  });
  if (!aggregate) throw refusal();
  await new UniversityRegistrationGrantGate().require(
    prisma,
    {
      tenantId,
      userId: user.sub,
      sessionId: user.sessionId ?? undefined,
      impersonated: Boolean(user.actorSub || user.impersonationSessionId),
    },
    aggregate.organization_id,
  );
  return cached;
};
