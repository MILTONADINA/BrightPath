/**
 * Feature 96 FR-016: what a reader adds to its own legacy query. The caller
 * keeps its legacy predicate (minus `superseded`) and adds `placed`;
 * `unplaced` are live members no section can be named for.
 */
import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  liveLearnerIds,
  loadMembershipFacts,
  type FactsQuery,
  type PlacedMembership,
} from './membership-facts.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type SchoolScope,
} from './membership-store';
import { excludingSuperseded } from './superseded.helper';

export async function membershipRoster(
  db: MembershipReader,
  q: FactsQuery,
  wanted: (membership: PlacedMembership) => boolean,
) {
  const facts = await loadMembershipFacts(db, q);
  const candidates = facts.placed.filter(wanted);
  const live = await liveLearnerIds(
    db,
    q,
    [...candidates, ...facts.unplaced].map((m) => m.learnerId),
  );
  return {
    superseded: facts.superseded,
    withdrawn: facts.withdrawn,
    placed: candidates.filter((m) => live.has(m.learnerId)),
    unplaced: facts.unplaced.filter((m) => live.has(m.learnerId)),
  };
}

/** The school a class of this tenant belongs to; null when there is none. */
export async function schoolOfClass(
  db: MembershipReader,
  tenantId: string,
  classId: string,
): Promise<string | null> {
  if (!hasMembershipStore(db)) return null;
  const row = await db.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
}

/** The school of each of these sections of the tenant, through its class. */
export async function schoolsOfSections(
  db: MembershipReader,
  tenantId: string,
  sectionIds: readonly string[],
): Promise<Map<string, string>> {
  if (!hasMembershipStore(db) || sectionIds.length === 0) return new Map();
  const rows = await db.class_sections.findMany({
    where: { tenant_id: tenantId, id: { in: [...sectionIds] } },
    select: { id: true, classes: { select: { organization_id: true } } },
    take: sectionIds.length,
  });
  return new Map(
    rows.flatMap((row) =>
      row.classes ? [[row.id, row.classes.organization_id] as const] : [],
    ),
  );
}

/**
 * Feature 96 FR-019: how many are enrolled in each section of one school: the
 * stored rows of learner-years the membership store does not hold, plus the
 * live members placed in the section. A client without the store counts the
 * stored rows exactly as before.
 */
export async function rosterCounts(
  db: MembershipReader &
    Pick<Prisma.TransactionClient, 'student_enrollments'>,
  q: SchoolScope,
  sectionIds: readonly string[],
): Promise<Map<string, number>> {
  const facts = await loadMembershipFacts(db, q);
  const wanted = new Set(sectionIds);
  const placed = facts.placed.filter((m) => wanted.has(m.classSectionId));
  const live = await liveLearnerIds(
    db,
    q,
    placed.map((m) => m.learnerId),
  );
  const counts = new Map<string, number>();
  for (const sectionId of wanted) {
    const inSection: Prisma.student_enrollmentsWhereInput = {
      tenant_id: q.tenantId,
      class_section_id: sectionId,
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
    };
    const where = hasMembershipStore(db)
      ? {
          ...inSection,
          class_sections: {
            tenant_id: q.tenantId,
            classes: {
              is: {
                tenant_id: q.tenantId,
                organization_id: q.organizationId,
              },
            },
          },
        }
      : inSection;
    const stored = await db.student_enrollments.count({
      where: excludingSuperseded(where, facts.superseded),
    });
    counts.set(
      sectionId,
      stored +
        placed.filter(
          (m) => m.classSectionId === sectionId && live.has(m.learnerId),
        ).length,
    );
  }
  return counts;
}
