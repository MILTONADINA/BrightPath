/**
 * Feature 88 FR-025: the one way a structure or course write runs.
 *
 * Writers of one tenant take turns on a lock. READ COMMITTED on purpose: a
 * statement behind the lock sees what was committed while it waited, a
 * serializable snapshot taken before the wait would not. Behind the lock the
 * live duty is read again, so a grant that ended while the request waited
 * writes nothing. Every refusal rolls the whole transaction back and says so
 * (`provenNoEffect`): the same request key works once its cause is gone.
 */
import {
  ConflictException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CourseDuty } from './university-course-catalogue.guard';
import { resolveTertiaryLeafIds } from './university-tertiary-scope.helper';

export interface StructureActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly schools: readonly string[];
}

const COMMITTED_FIRST: ReadonlySet<string> = new Set(['P2034', 'P2002']);

export function refusal(error: unknown): unknown {
  if (error instanceof HttpException)
    return Object.assign(error, { provenNoEffect: true as const });
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    COMMITTED_FIRST.has(error.code)
  )
    return Object.assign(
      new ConflictException({
        code: 'COURSE_CHANGED_CONCURRENTLY',
        message:
          'This record changed at the same time; read it again and retry',
      }),
      { provenNoEffect: true as const },
    );
  return error;
}

/** The schools of `actor` where the duty is still held, read in `tx`. */
async function schoolsStillHeld(
  tx: Prisma.TransactionClient,
  actor: StructureActor,
  duty: CourseDuty,
): Promise<string[]> {
  const held = await schoolsHolding(
    actor.tenantId,
    actor.userId,
    duty,
    new Date(),
    tx,
  );
  const schools = held.filter((school) => actor.schools.includes(school));
  if (schools.length === 0)
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  return schools;
}

export async function structureWrite<T, A extends StructureActor>(
  prisma: PrismaService,
  actor: A,
  duty: CourseDuty,
  work: (tx: Prisma.TransactionClient, live: A) => Promise<T>,
): Promise<T> {
  return structureTransaction(prisma, actor.tenantId, async (tx) => {
    const schools = await schoolsStillHeld(tx, actor, duty);
    return work(tx, { ...actor, schools });
  }).catch((error: unknown) => {
    throw refusal(error);
  });
}

/** Includes programme drafts, whose department reference has no FK lock. */
export function structureTransaction<T>(
  prisma: PrismaService,
  tenantId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const lockKey = `university-structure:${tenantId}`;
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
      );
      return work(tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

const STRUCTURE_DUTY: CourseDuty = 'academic.structure.manage';

const structureActor = (
  context: UniversityAuthorizationContext,
): StructureActor => ({
  tenantId: context.tenantId,
  userId: context.userId,
  schools: context.organizationScope.organizationIds,
});

/** The operational schools where the structure duty is still held in `tx`. */
export async function liveStructureSchools(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
): Promise<string[]> {
  const organizationIds = await schoolsStillHeld(
    tx,
    structureActor(context),
    STRUCTURE_DUTY,
  );
  return resolveTertiaryLeafIds(
    tx,
    { ...context, organizationScope: { tenantWide: false, organizationIds } },
    'department.write',
  );
}

/** One faculty or department write under the live structure duty. */
export function managedStructureWrite<T>(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  work: (
    tx: Prisma.TransactionClient,
    live: UniversityAuthorizationContext,
  ) => Promise<T>,
): Promise<T> {
  return structureWrite(
    prisma,
    structureActor(context),
    STRUCTURE_DUTY,
    (tx, { schools }) =>
      work(tx, {
        ...context,
        organizationScope: { tenantWide: false, organizationIds: [...schools] },
      }),
  );
}

/** The present school of a faculty, its row held until the write ends. */
export async function lockFacultySchool(
  tx: Prisma.TransactionClient,
  tenantId: string,
  facultyId: string,
): Promise<string | null> {
  const [row] = await tx.$queryRaw<{ organization_id: string }[]>(Prisma.sql`
    SELECT organization_id FROM public.faculties
     WHERE id = ${facultyId}::uuid AND tenant_id = ${tenantId}::uuid
       FOR UPDATE`);
  return row?.organization_id ?? null;
}

/** The present school of a department; both rows are held, department first. */
export async function lockDepartmentSchool(
  tx: Prisma.TransactionClient,
  tenantId: string,
  departmentId: string,
): Promise<string | null> {
  const [row] = await tx.$queryRaw<{ faculty_id: string }[]>(Prisma.sql`
    SELECT faculty_id FROM public.academic_departments
     WHERE id = ${departmentId}::uuid AND tenant_id = ${tenantId}::uuid
       FOR UPDATE`);
  return row ? lockFacultySchool(tx, tenantId, row.faculty_id) : null;
}
