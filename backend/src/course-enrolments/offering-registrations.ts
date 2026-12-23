import { readCompleteSet } from '../common/complete-read.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';

// Its own budget: importing the university read helpers would put their tables
// into the import closure of the timetable view operation.
const ENROLMENT_READ = { pageSize: 500, ceiling: 20_000 } as const;

const COURSE_ENROLMENTS_MIGRATION =
  '20261223016000_tertiary_course_enrolments.sql';

/**
 * FR-020 (feature 89): the offerings of a learner's course enrolments in force
 * in one school. Enrolments are append-only and end by a separate end fact, so
 * every enrolment is read (a page limit could drop a live one behind ended ones)
 * and the ended ones are subtracted. Both reads name tenant and school. Where
 * the tables are not applied the refusal names their migration.
 */
export function offeringRegistrations(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  studentId: string,
): Promise<string[]> {
  return requireAppliedSchema(
    'Course enrolments',
    COURSE_ENROLMENTS_MIGRATION,
    () => inForce(prisma, tenantId, organizationId, studentId),
  );
}

async function inForce(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  studentId: string,
): Promise<string[]> {
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const enrolments = await readCompleteSet(
    'the course enrolments of the learner',
    (take, cursorId) =>
      prisma.tertiary_course_enrolments.findMany({
        where: { ...school, student_id: studentId },
        orderBy: { id: 'asc' },
        select: { id: true, offering_id: true },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    ENROLMENT_READ,
  );
  if (enrolments.length === 0) return [];
  const ends = await prisma.tertiary_course_enrolment_ends.findMany({
    where: { ...school, enrolment_id: { in: enrolments.map((e) => e.id) } },
    select: { enrolment_id: true },
    // One end fact per enrolment at most (unique), so this is the whole set.
    take: enrolments.length,
  });
  const ended = new Set(ends.map((e) => e.enrolment_id));
  return [
    ...new Set(
      enrolments.filter((e) => !ended.has(e.id)).map((e) => e.offering_id),
    ),
  ];
}
