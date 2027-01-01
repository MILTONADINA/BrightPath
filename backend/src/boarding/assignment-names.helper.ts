import type { PrismaService } from '../prisma/prisma.service';

/** Names for the assignment reads. Every query carries the tenant and, where
 * the table has one, the school; an id that resolves to nothing has no name.
 */
export interface AssignmentSchool {
  tenantId: string;
  schoolId: string;
}

export interface NamedStaff {
  id: string;
  user_id: string;
  staff_number: string;
}

const distinct = (ids: readonly (string | null | undefined)[]) => [
  ...new Set(ids.filter((id): id is string => typeof id === 'string')),
];

/** Display name per staff row id: the recorded name, else the staff number. */
export async function staffRowNames(
  prisma: PrismaService,
  school: Pick<AssignmentSchool, 'tenantId'>,
  rows: readonly NamedStaff[],
): Promise<Map<string, string>> {
  if (rows.length === 0) return new Map();
  const profiles = await prisma.profiles.findMany({
    where: {
      tenant_id: school.tenantId,
      id: { in: distinct(rows.map((row) => row.user_id)) },
    },
    select: { id: true, full_name: true },
    take: rows.length,
  });
  const byUser = new Map(profiles.map((p) => [p.id, p.full_name?.trim()]));
  return new Map(
    rows.map((row) => [row.id, byUser.get(row.user_id) || row.staff_number]),
  );
}

const STAFF_SELECT = { id: true, user_id: true, staff_number: true } as const;

const schoolWhere = (school: AssignmentSchool) => ({
  tenant_id: school.tenantId,
  organization_id: school.schoolId,
});

/** Keyed by sign-in account. Departed staff keep their name in history. */
export async function staffNamesByAccount(
  prisma: PrismaService,
  school: AssignmentSchool,
  userIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = distinct(userIds);
  if (ids.length === 0) return new Map();
  const staff = await prisma.staff.findMany({
    where: { ...schoolWhere(school), user_id: { in: ids } },
    select: STAFF_SELECT,
    take: ids.length,
  });
  const names = await staffRowNames(prisma, school, staff);
  return new Map(staff.map((row) => [row.user_id, names.get(row.id)!]));
}

/** Keyed by staff row id. */
export async function staffNamesById(
  prisma: PrismaService,
  school: AssignmentSchool,
  staffIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = distinct(staffIds);
  if (ids.length === 0) return new Map();
  const staff = await prisma.staff.findMany({
    where: { ...schoolWhere(school), id: { in: ids } },
    select: STAFF_SELECT,
    take: ids.length,
  });
  return staffRowNames(prisma, school, staff);
}

/** Keyed by employment id. */
export async function employmentStaffNames(
  prisma: PrismaService,
  school: AssignmentSchool,
  employmentIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = distinct(employmentIds);
  if (ids.length === 0) return new Map();
  const employments = await prisma.hr_employments.findMany({
    where: { ...schoolWhere(school), id: { in: ids } },
    select: { id: true, staff_id: true },
    take: ids.length,
  });
  const names = await staffNamesById(
    prisma,
    school,
    employments.map((row) => row.staff_id),
  );
  return new Map(
    employments.flatMap((row) => {
      const name = names.get(row.staff_id);
      return name ? [[row.id, name] as const] : [];
    }),
  );
}

/** Keyed by target id: department, class, or subject assignment. */
export async function assignmentTargetNames(
  prisma: PrismaService,
  school: AssignmentSchool,
  targets: readonly { kind?: string; target_id?: string | null }[],
): Promise<Map<string, string>> {
  const of = (kind: string) =>
    distinct(targets.filter((t) => t.kind === kind).map((t) => t.target_id));
  const names = new Map<string, string>();
  const departments = of('department');
  if (departments.length > 0) {
    const rows = await prisma.departments.findMany({
      where: { ...schoolWhere(school), id: { in: departments } },
      select: { id: true, name: true },
      take: departments.length,
    });
    rows.forEach((row) => names.set(row.id, row.name));
  }
  const classes = of('class');
  if (classes.length > 0) {
    const rows = await prisma.classes.findMany({
      where: { ...schoolWhere(school), id: { in: classes } },
      select: { id: true, name: true },
      take: classes.length,
    });
    rows.forEach((row) => names.set(row.id, row.name));
  }
  const subjects = of('subject');
  if (subjects.length > 0) {
    const rows = await prisma.subject_assignments.findMany({
      where: {
        tenant_id: school.tenantId,
        id: { in: subjects },
        classes: schoolWhere(school),
      },
      select: {
        id: true,
        subjects: { select: { name: true } },
        classes: { select: { name: true } },
      },
      take: subjects.length,
    });
    rows.forEach((row) =>
      names.set(row.id, `${row.subjects.name}, ${row.classes.name}`),
    );
  }
  return names;
}

/** Keyed by dormitory id. */
export async function dormitoryNames(
  prisma: PrismaService,
  school: AssignmentSchool,
  dormitoryIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = distinct(dormitoryIds);
  if (ids.length === 0) return new Map();
  const rows = await prisma.dormitories.findMany({
    where: { ...schoolWhere(school), id: { in: ids } },
    select: { id: true, name: true },
    take: ids.length,
  });
  return new Map(rows.map((row) => [row.id, row.name]));
}
