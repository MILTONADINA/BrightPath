import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
} from './university-registration-commit.helper';

export interface TransitionOfferingRow extends CommitOfferingRow {
  current_enrollment: number | null;
}

export interface TransitionState {
  windowSemester: { registration_start: Date; add_drop_deadline: Date };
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
    select: { registration_start: true, add_drop_deadline: true },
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

  const seats = await tx.tertiary_course_reservations.findMany({
    where: {
      tenant_id: tenantId,
      student_id: input.studentId,
      offering_id: { in: ids },
    },
    orderBy: { created_at: 'asc' },
    select: { offering_id: true, outcome: true },
  });
  const reserved = await tx.tertiary_course_reservations.groupBy({
    by: ['offering_id'],
    where: {
      tenant_id: tenantId,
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
