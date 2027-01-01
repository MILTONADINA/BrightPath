import { schoolSemester } from './school-semester.helper';
import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  UNIVERSITY_COMPLETE_READ,
  idCursorArgs,
} from './university-complete-reads.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  intentReused,
  sameTransitionIntent,
  seatsFromReservations,
  transitionRefusalError,
  transitionResultOf,
  type RegistrationTransitionResult,
} from './university-registration-transition.helper';
import {
  applyRegistrationTransition,
  type RegistrationTransitionKind,
} from '../academic/tertiary-registration.helper';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
} from './university-registration-commit.helper';

export interface TransitionOfferingRow extends CommitOfferingRow {
  current_enrollment: number | null;
}

export interface TransitionState {
  windowSemester: {
    id: string;
    registration_start: Date;
    add_drop_deadline: Date;
  };
  organizationId: string;
  offerings: TransitionOfferingRow[];
  seats: { offering_id: string; outcome: string }[];
  seatsRemaining: Record<string, number>;
}

/**
 * FR-009 read phase: the semester window, the offerings locked FOR UPDATE and
 * scope-checked, the learner's seat rows and the free seats per offering. Every
 * query is predicated on the tenant, the academic year and the semester.
 */
export async function loadTransitionState(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  input: {
    studentId: string;
    academicYearId: string;
    semester: number;
    offeringIds: string[];
  },
): Promise<TransitionState> {
  const tenantId = context.tenantId;
  const semester = await tx.semesters.findFirst({
    where: {
      tenant_id: tenantId,
      academic_year_id: input.academicYearId,
      semester_number: input.semester,
    },
    select: { id: true, registration_start: true, add_drop_deadline: true },
  });
  if (!semester) {
    throw new UnprocessableEntityException({
      code: 'REGISTRATION_PERIOD_NOT_FOUND',
      message: 'The academic period is not defined for this tenant',
    });
  }
  const ids = input.offeringIds;
  await tx.$queryRaw`SELECT id FROM public.course_offerings WHERE tenant_id = ${tenantId}::uuid AND id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
  const offerings = (await tx.course_offerings.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: ids },
      academic_year_id: input.academicYearId,
      semester: input.semester,
      is_active: true,
    },
    take: ids.length,
    select: {
      id: true,
      organization_id: true,
      max_enrollment: true,
      current_enrollment: true,
    },
  })) as TransitionOfferingRow[];
  const scope = checkOfferingScope(
    offerings,
    ids.length,
    context.organizationScope,
  );
  if (!scope.ok) throw registrationScopeError(scope.refusal);
  if (
    !(await schoolSemester(tx, tenantId, scope.organizationId, semester.id))
  ) {
    throw new UnprocessableEntityException({
      code: 'REGISTRATION_PERIOD_NOT_FOUND',
      message: 'The academic period is not defined for this tenant',
    });
  }

  const leaf = { tenant_id: tenantId, organization_id: scope.organizationId };
  const seats = await readCompleteSet(
    'the learner seats of the requested offerings',
    (take, cursorId) =>
      tx.tertiary_course_reservations.findMany({
        where: {
          ...leaf,
          student_id: input.studentId,
          offering_id: { in: ids },
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: { id: true, offering_id: true, outcome: true },
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
  const reserved = await tx.tertiary_course_reservations.groupBy({
    by: ['offering_id'],
    where: {
      ...leaf,
      offering_id: { in: ids },
      outcome: 'reserved',
    },
    _count: { _all: true },
  });
  const heldBy = new Map(reserved.map((r) => [r.offering_id, r._count._all]));
  const seatsRemaining: Record<string, number> = {};
  for (const o of offerings) {
    seatsRemaining[o.id] =
      (o.max_enrollment as number) - (heldBy.get(o.id) ?? 0);
  }
  return {
    windowSemester: semester,
    organizationId: scope.organizationId,
    offerings,
    seats,
    seatsRemaining,
  };
}

/**
 * FR-009..FR-014 retry rule: an intent already applied returns the same
 * transition identity and writes nothing. The intent key is unique per tenant,
 * so the lookup is tenant-wide; a prior row outside the caller's school scope
 * or for a different request is refused as a reused intent without revealing it.
 */
export async function replayPriorTransition(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  kind: string,
  dto: {
    intent_id: string;
    student_id: string;
    academic_year_id: string;
    semester: number;
    offering_id: string;
    late_permission_id?: string;
  },
  targetId: string | null,
): Promise<RegistrationTransitionResult | null> {
  const tenantId = context.tenantId;
  const prior = await tx.tertiary_registration_transitions.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  if (prior) {
    if (
      !scopeCoversOrganization(
        context.organizationScope,
        prior.organization_id,
      ) ||
      !sameTransitionIntent(prior, kind, dto, targetId)
    ) {
      throw intentReused();
    }
    return transitionResultOf(prior, 'replayed');
  }
  const aggregateReuse = await tx.tertiary_registration_aggregates.count({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  if (aggregateReuse > 0) throw intentReused();
  return null;
}

/**
 * FR-009 pure phase: authority (the caller passed the school scope check),
 * stale base, window, seat held and capacity version/seats, decided by the pure
 * transition rules. Throws the typed refusal; returns the transition identity.
 */
export function decidePureTransition(
  kind: RegistrationTransitionKind,
  context: UniversityAuthorizationContext,
  dto: {
    intent_id: string;
    student_id: string;
    base_version: number;
    offering_id: string;
    capacity_version: number;
  },
  input: {
    state: TransitionState;
    version: number;
    windowOpen: boolean;
    targetId: string | undefined;
  },
): { transitionId: string } {
  const actedOn = input.targetId ?? dto.offering_id;
  const outcome = applyRegistrationTransition(
    {
      learnerId: dto.student_id,
      version: input.version,
      seats: seatsFromReservations(input.state.seats),
      history: [],
    },
    {
      kind,
      intentId: dto.intent_id,
      actorId: context.userId,
      // loadTransitionState refuses every caller outside the offerings' school.
      authorised: true,
      baseVersion: dto.base_version,
      windowOpen: input.windowOpen,
      offeringId: dto.offering_id,
      targetOfferingId: input.targetId,
      capacityVersion: dto.capacity_version,
      liveCapacityVersion:
        input.state.offerings.find((o) => o.id === actedOn)
          ?.current_enrollment ?? 0,
      seatsRemaining: input.state.seatsRemaining,
    },
  );
  if (outcome.status === 'refused') {
    throw transitionRefusalError(outcome.reason);
  }
  if (outcome.status === 'replayed') throw intentReused();
  return { transitionId: outcome.transitionId };
}
