/**
 * J071 / feature 88 FR-003 and FR-005 (PROVISIONAL, OQ-SCREENS-88-1): a course
 * registration is evaluated and submitted only by a holder of the named grant
 * TERTIARY_REGISTRATION_SUBMIT at the offerings' school. No role label admits.
 * FR-027: a learner acts on their own record through their own routes.
 * The grant AND the session's second factor are read on the caller's
 * transaction, so what held at the door but ran out during a lock wait refuses.
 */
import {
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { PrismaService } from '../prisma/prisma.service';

export const REGISTRATION_SUBMIT_CAPABILITY = 'TERTIARY_REGISTRATION_SUBMIT';

/** FR-026: each transition has its own grant. */
export const REGISTRATION_TRANSITION_CAPABILITY = {
  add: 'TERTIARY_REGISTRATION_ADD',
  drop: 'TERTIARY_REGISTRATION_DROP',
  swap: 'TERTIARY_REGISTRATION_SWAP',
  withdraw: 'TERTIARY_REGISTRATION_WITHDRAW',
  correct: 'TERTIARY_REGISTRATION_CORRECT',
} as const;

export interface RegistrationActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly sessionId?: string | null;
  readonly impersonated?: boolean;
}

export type RegistrationGrantClient = CapabilityHoldingClient &
  Pick<
    PrismaService,
    '$queryRaw' | 'students' | 'tertiary_offering_publications'
  >;

/** Staff act by a stored grant; a learner acts only on their own record. */
export type RegistrationPath = 'staff' | 'learner';

export interface RegistrationAdmission {
  readonly path: RegistrationPath;
  readonly studentId: string;
  readonly organizationId: string;
  readonly capability: string;
  /** The offerings acted on; a learner needs each one published. */
  readonly offeringIds: readonly string[];
}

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
    capability: string = REGISTRATION_SUBMIT_CAPABILITY,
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
      capability,
      actor.userId,
      new Date(),
      db,
      elevation !== null,
    );
    if (!held) throw refusal();
  }

  /**
   * FR-026 / FR-027. Staff: the grant, and never their own record. A learner:
   * the account the record names, no grant of this kind, a proven second
   * factor and published offerings (whose period then decides the window).
   */
  async admit(
    db: RegistrationGrantClient,
    actor: RegistrationActor,
    input: RegistrationAdmission,
  ): Promise<void> {
    if (input.path === 'staff') {
      await this.require(db, actor, input.organizationId, input.capability);
      await refuseOwnRegistration(db, actor, input.studentId);
      return;
    }
    if (actor.impersonated) throw refusal();
    const own = await db.students.findFirst({
      where: {
        id: input.studentId,
        tenant_id: actor.tenantId,
        profile_id: actor.userId,
      },
      select: { id: true },
    });
    if (!own) {
      throw new ForbiddenException({
        code: 'TERTIARY.REGISTRATION.NOT_OWN_RECORD',
        message: 'A learner acts only on the record linked to their account',
      });
    }
    const alsoStaff = await holdsCapability(
      actor.tenantId,
      input.organizationId,
      input.capability,
      actor.userId,
      new Date(),
      db,
      true,
    );
    if (alsoStaff) throw ownRecordRefusal();
    const elevation = await loadSessionElevation(
      db,
      actor.userId,
      actor.sessionId ?? null,
    );
    if (elevation === null) {
      throw new DomainException(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor, then repeat the request',
      );
    }
    const ids = [...new Set(input.offeringIds)];
    const published = await db.tertiary_offering_publications.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: input.organizationId,
        offering_id: { in: ids },
      },
      select: { offering_id: true },
      take: ids.length,
    });
    if (published.length !== ids.length) {
      throw new UnprocessableEntityException({
        code: 'TERTIARY.REGISTRATION.NOT_PUBLISHED',
        message: 'A learner registers only for published offerings',
      });
    }
  }
}

const ownRecordRefusal = () =>
  new ForbiddenException({
    code: 'TERTIARY.REGISTRATION.OWN_RECORD_REFUSED',
    message: 'Nobody submits their own course registration',
  });

/** A grant holder never acts on their own learner record. */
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
  if (own) throw ownRecordRefusal();
}

/**
 * INV-CONC-002: a stored submit answer is returned only to the person who
 * committed it, while that person still holds the grant and the factor.
 */
const submitReplayView =
  (path: RegistrationPath): ReplayView =>
  async (prisma, tenantId, cached, request) => {
    const user = (request as unknown as RoleScopedRequest).user;
    const body = cached as {
      aggregate_id?: string;
      data?: { aggregate_id?: string };
    };
    const id = body.data?.aggregate_id ?? body.aggregate_id;
    if (!tenantId || !user?.sub || !id) throw refusal();
    const aggregate = await prisma.tertiary_registration_aggregates.findFirst({
      where: { id, tenant_id: tenantId, created_by: user.sub },
      select: { organization_id: true, student_id: true },
    });
    if (!aggregate) throw refusal();
    await new UniversityRegistrationGrantGate().admit(
      prisma,
      actorOf(tenantId, user),
      {
        path,
        studentId: aggregate.student_id,
        organizationId: aggregate.organization_id,
        capability: REGISTRATION_SUBMIT_CAPABILITY,
        offeringIds: [],
      },
    );
    return cached;
  };

export const tertiaryRegistrationReplayView = submitReplayView('staff');
export const learnerRegistrationReplayView = submitReplayView('learner');

function actorOf(
  tenantId: string,
  user: RoleScopedRequest['user'],
): RegistrationActor {
  return {
    tenantId,
    userId: user.sub,
    sessionId: user.sessionId ?? undefined,
    impersonated: Boolean(user.actorSub || user.impersonationSessionId),
  };
}

/**
 * INV-CONC-002: a stored transition answer is returned only to the person who
 * applied it, while that person still holds that kind's grant and the factor.
 */
const transitionReplayView =
  (path: RegistrationPath): ReplayView =>
  async (prisma, tenantId, cached, request) => {
    const user = (request as unknown as RoleScopedRequest).user;
    const body = cached as {
      transition_id?: string;
      data?: { transition_id?: string };
    };
    const id = body.data?.transition_id ?? body.transition_id;
    if (!tenantId || !user?.sub || !id) throw refusal();
    const row = await prisma.tertiary_registration_transitions.findFirst({
      where: { tenant_id: tenantId, transition_id: id, actor_id: user.sub },
      select: { organization_id: true, kind: true, student_id: true },
    });
    const capability =
      row &&
      REGISTRATION_TRANSITION_CAPABILITY[
        row.kind as keyof typeof REGISTRATION_TRANSITION_CAPABILITY
      ];
    if (!row || !capability) throw refusal();
    await new UniversityRegistrationGrantGate().admit(
      prisma,
      actorOf(tenantId, user),
      {
        path,
        studentId: row.student_id,
        organizationId: row.organization_id,
        capability,
        offeringIds: [],
      },
    );
    return cached;
  };

export const registrationTransitionReplayView = transitionReplayView('staff');
export const learnerWithdrawalReplayView = transitionReplayView('learner');
