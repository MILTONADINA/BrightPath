/**
 * Feature 96 FR-016: the members a fee run bills. Year and grade come from
 * stored facts (the membership's calendar version and the linked section's
 * class); a term run takes a membership that began by the term's end, and reads
 * the term's legacy row of a learner whose open membership begins later.
 */
import { canonicalId } from '../common/validation/canonical-uuid';
import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { membershipRoster } from './membership-roster.helper';
import { hasMembershipStore, type MembershipReader } from './membership-store';

export interface FeeCohortScope {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  /** Null: every grade. */
  gradeLevelId: string | null;
  termId: string | null;
}

export async function feeRoster(
  db: MembershipReader,
  scope: FeeCohortScope,
  learnerIds?: readonly string[],
) {
  const year = canonicalId(scope.academicYearId);
  const grade =
    scope.gradeLevelId === null ? null : canonicalId(scope.gradeLevelId);
  let termEnd: Date | null = null;
  if (scope.termId && hasMembershipStore(db)) {
    const term = await db.terms.findFirst({
      where: {
        id: scope.termId,
        tenant_id: scope.tenantId,
        academic_year_id: scope.academicYearId,
      },
      select: { end_date: true },
    });
    termEnd = term?.end_date ?? null;
  }
  const inTerm = (m: { effectiveFrom: Date }) =>
    !scope.termId || (termEnd !== null && m.effectiveFrom <= termEnd);
  const roster = await membershipRoster(
    db,
    {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      ...(learnerIds ? { learnerIds } : {}),
      ...(termEnd ? { begunBy: termEnd } : {}),
    },
    (m) =>
      m.academicYearId === year &&
      (grade === null || m.gradeLevelId === grade) &&
      inTerm(m),
  );
  // An unplaced member has no grade, so every grade's run of the year lists it.
  return {
    ...roster,
    withdrawn: roster.withdrawn.filter((m) => m.academicYearId === year),
    unplaced: roster.unplaced.filter(
      (m) => m.academicYearId === year && inTerm(m),
    ),
  };
}

/**
 * Learners whose withdrawn membership wins over a legacy row the run's own
 * predicate still matches as enrolled. They are never billed; the run lists
 * them so the refusal is visible. `legacy` carries the tenant and the school.
 */
export async function withdrawnStillEnrolled(
  db: Pick<Prisma.TransactionClient, 'student_enrollments'>,
  legacy: Prisma.student_enrollmentsWhereInput,
  withdrawn: readonly { learnerId: string }[],
): Promise<Map<string, string | null>> {
  const ids = [...new Set(withdrawn.map((m) => m.learnerId))];
  if (ids.length === 0) return new Map();
  const rows = await db.student_enrollments.findMany({
    // prisma-scan-allow-unbounded -- the rows of a bounded learner id list in
    // one year: a cut list would drop a learner's refusal line.
    where: { AND: [legacy, { student_id: { in: ids } }] },
    select: { id: true, student_id: true },
  });
  const byStudent = new Map<string, string | null>();
  for (const row of rows) {
    // Two rows name no single enrolment, as in the billed cohort.
    byStudent.set(
      row.student_id,
      byStudent.has(row.student_id) ? null : row.id,
    );
  }
  return byStudent;
}

/** Unplaced learners who are not captured and hold no legacy row of the year. */
export async function unspokenFor(
  db: Pick<Prisma.TransactionClient, 'student_enrollments'>,
  scope: Pick<FeeCohortScope, 'tenantId' | 'organizationId' | 'academicYearId'>,
  unplaced: readonly { learnerId: string }[],
  captured: ReadonlySet<string>,
): Promise<string[]> {
  const ids = [...new Set(unplaced.map((m) => m.learnerId))].filter(
    (id) => !captured.has(id),
  );
  if (ids.length === 0) return [];
  const legacy = await db.student_enrollments.findMany({
    // prisma-scan-allow-unbounded -- distinct learners of a bounded id list: a
    // cut list would refuse a learner who is billed by a legacy row.
    where: {
      tenant_id: scope.tenantId,
      academic_year_id: scope.academicYearId,
      student_id: { in: ids },
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      students: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    },
    select: { student_id: true },
    distinct: ['student_id'],
  });
  const spoken = new Set(legacy.map((row) => row.student_id));
  return ids.filter((id) => !spoken.has(id));
}

/**
 * One billable membership id per learner. Memberships in the same section are
 * one placement; different sections are ambiguous and give null, as two legacy
 * rows do.
 */
export function billableMemberships(
  placed: readonly {
    learnerId: string;
    membershipId: string;
    classSectionId: string;
  }[],
): Map<string, string | null> {
  const bySection = new Map<string, Map<string, string>>();
  for (const m of [...placed].sort((a, b) =>
    a.membershipId.localeCompare(b.membershipId),
  )) {
    const sections = bySection.get(m.learnerId) ?? new Map<string, string>();
    if (!sections.has(m.classSectionId)) {
      sections.set(m.classSectionId, m.membershipId);
    }
    bySection.set(m.learnerId, sections);
  }
  return new Map(
    [...bySection].map(([learnerId, sections]) => [
      learnerId,
      sections.size === 1 ? [...sections.values()][0] : null,
    ]),
  );
}
