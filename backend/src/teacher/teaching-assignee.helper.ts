/**
 * Feature 31 FR-001 (PROVISIONAL, BM-066): a teaching assignment at a school
 * counts only while the person is in live employment AT THAT SCHOOL, or has no
 * staff record there and holds a live staff role grant there: a record that is
 * suspended or ended vetoes the grant (BM-173). Decided per school: a staff row
 * at a sibling school keeps nothing alive here and vetoes nothing.
 *
 * Every `class_subjects` reader that answers what a person may do, or who
 * teaches a class, goes through one of the functions below. Outside it, since
 * they name no teacher: the subject count of a student's section, the reads
 * that only find sections or learners (head-of-department announcement and
 * directory), and the delete, cascade and backup guards.
 */
import type { Prisma } from '@prisma/client';
import {
  isStaffMemberOfSchool,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { toDbDate } from '../academic-versions/academic-version-common.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

export type AssignmentReaderClient = CapabilityHoldingClient &
  Pick<Prisma.TransactionClient, 'staff' | 'tenants'>;

/** More grant or staff rows than this are not examined, so none counts. */
const SCHOOL_BOUND = 200;
/** Far above what one person holds at one school. */
const RECORDS_PER_PERSON = 20;

/**
 * `staff.employment_status` values that count. `suspended` and `terminated`,
 * the other two the product writes, do not, nor does any value not named here.
 */
const LIVE_EMPLOYMENT = ['active', 'probation', 'on_leave'];

/**
 * The staff rows that employ their person now: not deleted, in a live state,
 * and no termination, resignation or contract end date before today on the
 * school calendar (the tenant zone). The conditions sit under `AND`, so a
 * caller may add its own `OR`.
 */
export async function liveStaffWhere(
  db: Pick<Prisma.TransactionClient, 'tenants'>,
  tenantId: string,
  now: Date = new Date(),
): Promise<Prisma.staffWhereInput> {
  const today = toDbDate(await resolveTenantLocalDate(db, tenantId, now));
  return {
    deleted_at: null,
    employment_status: { in: LIVE_EMPLOYMENT },
    AND: [
      {
        OR: [{ termination_date: null }, { termination_date: { gte: today } }],
      },
      {
        OR: [{ resignation_date: null }, { resignation_date: { gte: today } }],
      },
      {
        OR: [
          { contract_end_date: null },
          { contract_end_date: { gte: today } },
        ],
      },
    ],
  };
}

/**
 * Of the people asked about, those with any staff record at the school, live or
 * not. Their record decides and no grant does. A list that fills the bound may
 * be cut short, so then everyone counts as recorded (nobody is admitted by a
 * grant past a record that was not read).
 */
export async function staffRecordHolders(
  db: Pick<Prisma.TransactionClient, 'staff'>,
  tenantId: string,
  schoolId: string,
  userIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const asked = [...userIds];
  if (asked.length === 0) return new Set();
  const bound = asked.length * RECORDS_PER_PERSON;
  const rows = await db.staff.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: schoolId,
      deleted_at: null,
      OR: [{ user_id: { in: asked } }, { profile_id: { in: asked } }],
    },
    select: { user_id: true, profile_id: true },
    take: bound,
  });
  if (rows.length >= bound) return new Set(asked);
  const recorded = new Set(
    rows.flatMap((row) => [row.user_id, row.profile_id]),
  );
  return new Set(asked.filter((userId) => recorded.has(userId)));
}

/** The sections of these schools. Add it under `AND`. */
export function sectionsOfSchools(
  schools: string[],
): Prisma.class_sectionsWhereInput {
  return {
    OR: [
      { classes: { organization_id: { in: schools } } },
      { programs: { organization_id: { in: schools } } },
    ],
  };
}

/** The schools where the person's assignments count now. */
export async function teachingSchoolsOf(
  db: AssignmentReaderClient,
  tenantId: string,
  userId: string,
  now: Date = new Date(),
): Promise<string[]> {
  const staff = await db.staff.findMany({
    where: {
      tenant_id: tenantId,
      ...(await liveStaffWhere(db, tenantId, now)),
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { organization_id: true },
    take: SCHOOL_BOUND,
  });
  const schools = new Set(staff.map((row) => row.organization_id));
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
  if (rows.length === 0 || rows.length > SCHOOL_BOUND) return [...schools];
  // A school where the person has a record is decided by the record alone.
  const records = await db.staff.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { organization_id: true },
    take: SCHOOL_BOUND + 1,
  });
  if (records.length > SCHOOL_BOUND) return [...schools];
  const recorded = new Set(records.map((row) => row.organization_id));
  for (const { organization_id: school } of rows) {
    if (!school || recorded.has(school) || schools.has(school)) continue;
    if (await isStaffMemberOfSchool(tenantId, school, userId, now, db)) {
      schools.add(school);
    }
  }
  return [...schools];
}

/**
 * Spread into a `class_subjects` filter about one person: keeps only the
 * sections of schools where their assignments count.
 */
export async function liveAssignmentOnly(
  db: AssignmentReaderClient,
  tenantId: string,
  userId: string,
): Promise<Pick<Prisma.class_subjectsWhereInput, 'AND'>> {
  const schools = await teachingSchoolsOf(db, tenantId, userId);
  return { AND: [{ class_sections: sectionsOfSchools(schools) }] };
}

/**
 * THE rule for "may this person be assigned to teach at this school now"
 * (Feature 31 FR-001): live employment at the school or, for a person with no
 * staff record there, a live staff role grant there. The list form answers for
 * the candidates it is given: a read that offers teachers asks here (with a
 * bounded page: one grant read per candidate without a staff row). The save
 * asks `mayBeAssignedAt`. Also the rule for whose assignments count.
 */
export async function assigneesCountingAt(
  db: AssignmentReaderClient,
  tenantId: string,
  schoolId: string,
  userIds: readonly string[],
  now: Date = new Date(),
): Promise<ReadonlySet<string>> {
  const asked = [...new Set(userIds)];
  if (asked.length === 0 || !schoolId) return new Set();
  const employed = await db.staff.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: schoolId,
      ...(await liveStaffWhere(db, tenantId, now)),
      OR: [{ user_id: { in: asked } }, { profile_id: { in: asked } }],
    },
    select: { user_id: true, profile_id: true },
    take: asked.length * 2,
  });
  const withStaff = new Set(
    employed.flatMap((row) => [row.user_id, row.profile_id]),
  );
  const recorded = await staffRecordHolders(
    db,
    tenantId,
    schoolId,
    asked.filter((userId) => !withStaff.has(userId)),
  );
  const counting = new Set<string>();
  for (const userId of asked) {
    if (
      withStaff.has(userId) ||
      (!recorded.has(userId) &&
        (await isStaffMemberOfSchool(tenantId, schoolId, userId, now, db)))
    ) {
      counting.add(userId);
    }
  }
  return counting;
}

/** The same rule for one person. */
export async function mayBeAssignedAt(
  db: AssignmentReaderClient,
  tenantId: string,
  schoolId: string,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const may = await assigneesCountingAt(db, tenantId, schoolId, [userId], now);
  return may.has(userId);
}
