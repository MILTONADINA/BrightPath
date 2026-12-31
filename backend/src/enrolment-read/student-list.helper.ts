/**
 * Feature 96 FR-016: the student list's class column and class filter. With no
 * membership in play, rows and predicates are returned unchanged.
 */
import { canonicalId } from '../common/validation/canonical-uuid';
import type { Prisma } from '@prisma/client';
import { loadMembershipFacts } from './membership-facts.helper';
import { membershipRoster, schoolOfClass } from './membership-roster.helper';
import { hasMembershipStore, type MembershipReader } from './membership-store';
import { supersededClauses } from './superseded.helper';

export type StudentListDb = MembershipReader &
  Partial<Pick<Prisma.TransactionClient, 'student_enrollments'>>;

/** Restrict `where` to the class: legacy rows still current, or placed members. */
export async function classFilter(
  db: MembershipReader,
  tenantId: string,
  classId: string,
  where: Prisma.studentsWhereInput,
  legacy: Prisma.student_enrollmentsWhereInput,
): Promise<Prisma.studentsWhereInput> {
  const organizationId = await schoolOfClass(db, tenantId, classId);
  const members = organizationId
    ? await membershipRoster(
        db,
        { tenantId, organizationId },
        (m) => m.classId === canonicalId(classId),
      )
    : { superseded: [], placed: [] };
  if (members.superseded.length === 0) {
    return { ...where, student_enrollments: { some: legacy } };
  }
  const condition: Prisma.studentsWhereInput = {
    OR: [
      {
        student_enrollments: {
          some: {
            ...legacy,
            NOT: { OR: supersededClauses(members.superseded) },
          },
        },
      },
      { id: { in: members.placed.map((m) => m.learnerId) } },
    ],
  };
  // AND, so neither the search OR nor the caller's scope is overwritten.
  return { ...where, AND: [where.AND ?? [], condition].flat() };
}

interface ListEnrolment {
  id: string;
  term_id: string | null;
  class_sections: {
    id: string;
    classes: { id: string; name: string } | null;
  };
}

/** The list select's enrolment entries: each carries its id. */
function isListEnrolments(value: unknown): value is ListEnrolment[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) => typeof entry === 'object' && entry !== null && 'id' in entry,
    )
  );
}

async function membershipEntries(
  db: StudentListDb,
  tenantId: string,
  learnerIds: string[],
) {
  const removed = new Set<string>();
  const added = new Map<string, ListEnrolment[]>();
  const legacy = db.student_enrollments;
  if (!legacy || !hasMembershipStore(db)) return { removed, added };
  const students = await db.students.findMany({
    where: { tenant_id: tenantId, id: { in: learnerIds } },
    select: { id: true, organization_id: true },
    take: learnerIds.length,
  });
  const bySchool = new Map<string, string[]>();
  for (const s of students) {
    bySchool.set(s.organization_id, [
      ...(bySchool.get(s.organization_id) ?? []),
      s.id,
    ]);
  }
  for (const [organizationId, ids] of bySchool) {
    const facts = await loadMembershipFacts(db, {
      tenantId,
      organizationId,
      learnerIds: ids,
    });
    if (facts.superseded.length === 0) continue;
    const rows = await legacy.findMany({
      // prisma-scan-allow-unbounded -- the legacy rows of one page of learners
      // of one school; a cut list would leave a superseded class on screen.
      where: {
        tenant_id: tenantId,
        student_id: { in: ids },
        students: { tenant_id: tenantId, organization_id: organizationId },
        OR: supersededClauses(facts.superseded),
      },
      select: { id: true },
    });
    for (const row of rows) removed.add(row.id);
    for (const m of facts.placed) {
      added.set(m.learnerId, [
        ...(added.get(m.learnerId) ?? []),
        {
          id: m.membershipId,
          term_id: null,
          class_sections: {
            id: m.classSectionId,
            classes: { id: m.classId, name: m.className },
          },
        },
      ]);
    }
  }
  return { removed, added };
}

/** Replace superseded legacy entries of the page with the placed memberships. */
export async function withMembershipClasses<R extends { id: string }>(
  db: StudentListDb,
  tenantId: string,
  rows: R[],
): Promise<R[]> {
  if (!hasMembershipStore(db) || rows.length === 0) return rows;
  const { removed, added } = await membershipEntries(
    db,
    tenantId,
    rows.map((r) => r.id),
  );
  if (removed.size === 0 && added.size === 0) return rows;
  return rows.map((row) => {
    if (!('student_enrollments' in row)) return row;
    const stored = isListEnrolments(row.student_enrollments)
      ? row.student_enrollments
      : [];
    return {
      ...row,
      student_enrollments: [
        ...stored.filter((e) => !removed.has(e.id)),
        ...(added.get(row.id) ?? []),
      ],
    };
  });
}
