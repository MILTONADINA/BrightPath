/**
 * Feature 31 FR-001 (PROVISIONAL, BM-066): a teaching assignment may name a
 * person with no staff row. That person teaches at a school only while they
 * hold a live staff role grant there; once it ends or is revoked the
 * assignment is stale. A person with a staff row is decided as before.
 *
 * Every `class_subjects` reader that answers what a person may do, or who
 * teaches a class, goes through one of the functions below.
 */
import type { Prisma } from '@prisma/client';
import {
  isStaffMemberOfSchool,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';

export type AssignmentReaderClient = CapabilityHoldingClient &
  Pick<Prisma.TransactionClient, 'staff'>;

/** More grant schools than this are not examined, so none counts. */
const SCHOOL_BOUND = 200;

/**
 * For a person with no staff row, the schools where their staff grant is live.
 * `null` for a person with a staff row: nothing narrows their assignments.
 */
export async function grantOnlyTeachingSchools(
  db: AssignmentReaderClient,
  tenantId: string,
  userId: string,
  now: Date = new Date(),
): Promise<string[] | null> {
  const staff = await db.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (staff) return null;
  const rows = await db.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: userId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    take: SCHOOL_BOUND + 1,
  });
  if (rows.length > SCHOOL_BOUND) return [];
  const live: string[] = [];
  for (const { organization_id: school } of rows) {
    if (
      school &&
      (await isStaffMemberOfSchool(tenantId, school, userId, now, db))
    ) {
      live.push(school);
    }
  }
  return live;
}

/**
 * Spread into a `class_subjects` filter about one person: it adds nothing for a
 * person with a staff row, and otherwise keeps only the sections of schools
 * where their staff grant is live.
 */
export async function liveAssignmentOnly(
  db: AssignmentReaderClient,
  tenantId: string,
  userId: string,
): Promise<Pick<Prisma.class_subjectsWhereInput, 'AND'>> {
  const schools = await grantOnlyTeachingSchools(db, tenantId, userId);
  if (schools === null) return {};
  return {
    AND: [
      {
        class_sections: {
          OR: [
            { classes: { organization_id: { in: schools } } },
            { programs: { organization_id: { in: schools } } },
          ],
        },
      },
    ],
  };
}

/** Of several people, those whose assignments at `schoolId` count now. */
export async function assigneesCountingAt(
  db: AssignmentReaderClient,
  tenantId: string,
  schoolId: string,
  userIds: readonly string[],
  now: Date = new Date(),
): Promise<ReadonlySet<string>> {
  const asked = [...new Set(userIds)];
  if (asked.length === 0) return new Set();
  const withStaff = new Set(
    (
      await db.staff.findMany({
        where: {
          tenant_id: tenantId,
          user_id: { in: asked },
          deleted_at: null,
        },
        select: { user_id: true },
        take: asked.length,
      })
    ).map((row) => row.user_id),
  );
  const counting = new Set<string>();
  for (const userId of asked) {
    if (
      withStaff.has(userId) ||
      (await isStaffMemberOfSchool(tenantId, schoolId, userId, now, db))
    ) {
      counting.add(userId);
    }
  }
  return counting;
}
