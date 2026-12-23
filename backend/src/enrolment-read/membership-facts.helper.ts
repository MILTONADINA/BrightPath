/**
 * Feature 96 FR-015: what the membership store says about a school. Every query
 * carries the tenant and the school, and every set is read completely.
 */
import { readCompleteSet } from '../common/complete-read.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type MembershipStore,
  type SchoolScope,
} from './membership-store';

const BUDGET = { pageSize: 500, ceiling: 50_000 };

export interface PlacedMembership {
  membershipId: string;
  learnerId: string;
  academicYearId: string;
  cohortVersionId: string;
  classSectionId: string;
  classId: string;
  sectionName: string;
  className: string;
  gradeLevelId: string;
  effectiveFrom: Date;
}

export interface UnplacedMembership {
  membershipId: string;
  learnerId: string;
  academicYearId: string;
  cohortVersionId: string;
  effectiveFrom: Date;
}

/** A learner-year the membership store owns: its legacy row is not read. */
export interface SupersededYear {
  learnerId: string;
  academicYearId: string;
  /**
   * Set when only ended memberships own the year: when the last end was
   * recorded. A legacy row recorded later is a readmission and is read.
   */
  endedAt?: Date;
}

export interface MembershipFacts {
  superseded: SupersededYear[];
  placed: PlacedMembership[];
  unplaced: UnplacedMembership[];
}

export interface FactsQuery extends SchoolScope {
  learnerIds?: readonly string[];
  /** Civil day of a dated read (attendance). Absent: memberships not ended. */
  asOf?: Date;
  /**
   * Last day of the term being read (fees). A membership that begins later is
   * not yet effective there and supersedes nothing.
   */
  beganBy?: Date;
}

const none = (): MembershipFacts => ({
  superseded: [],
  placed: [],
  unplaced: [],
});

/** Keyset step of a complete read. */
const page = (
  cursorId: string | null,
): { cursor?: { id: string }; skip?: number } =>
  cursorId ? { cursor: { id: cursorId }, skip: 1 } : {};

function readMemberships(db: MembershipStore, q: FactsQuery) {
  return readCompleteSet(
    'school enrolment memberships',
    (take, cursorId) =>
      db.enrolment_memberships.findMany({
        where: {
          tenant_id: q.tenantId,
          organization_id: q.organizationId,
          status: 'active',
          ...(q.learnerIds ? { learner_id: { in: [...q.learnerIds] } } : {}),
        },
        select: {
          id: true,
          learner_id: true,
          cohort_version_id: true,
          calendar_version_id: true,
          effective_from: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...page(cursorId),
      }),
    BUDGET,
  );
}

function readEnds(db: MembershipStore, q: FactsQuery, ids: string[]) {
  return readCompleteSet(
    'school enrolment membership ends',
    (take, cursorId) =>
      db.enrolment_membership_ends.findMany({
        where: {
          tenant_id: q.tenantId,
          organization_id: q.organizationId,
          membership_id: { in: ids },
        },
        select: {
          id: true,
          membership_id: true,
          ended_on: true,
          created_at: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...page(cursorId),
      }),
    BUDGET,
  );
}

/** Published section per cohort version, only for sections proven in the school. */
async function readPlacements(
  db: MembershipStore,
  q: FactsQuery,
  cohortIds: string[],
) {
  const links = await db.cohort_section_link_versions.findMany({
    where: {
      tenant_id: q.tenantId,
      organization_id: q.organizationId,
      status: 'published',
      cohort_version_id: { in: cohortIds },
    },
    select: { cohort_version_id: true, class_section_id: true },
    // One published link per cohort version (unique index).
    take: cohortIds.length,
  });
  const sectionIds = [...new Set(links.map((l) => l.class_section_id))];
  const sections = await db.class_sections.findMany({
    where: {
      tenant_id: q.tenantId,
      id: { in: sectionIds },
      classes: {
        is: { tenant_id: q.tenantId, organization_id: q.organizationId },
      },
    },
    select: {
      id: true,
      name: true,
      classes: { select: { id: true, name: true, grade_level_id: true } },
    },
    take: sectionIds.length,
  });
  const byId = new Map(sections.map((s) => [s.id, s]));
  return new Map(
    links.map((l) => [l.cohort_version_id, byId.get(l.class_section_id)]),
  );
}

export async function loadMembershipFacts(
  db: MembershipReader,
  q: FactsQuery,
): Promise<MembershipFacts> {
  if (!hasMembershipStore(db) || q.learnerIds?.length === 0) return none();
  const memberships = await readMemberships(db, q);
  if (memberships.length === 0) return none();
  const calendarIds = [
    ...new Set(memberships.map((m) => m.calendar_version_id)),
  ];
  const calendars = await db.academic_calendar_versions.findMany({
    where: {
      tenant_id: q.tenantId,
      organization_id: q.organizationId,
      id: { in: calendarIds },
    },
    select: { id: true, academic_year_id: true },
    take: calendarIds.length,
  });
  const yearOf = new Map(calendars.map((c) => [c.id, c.academic_year_id]));
  const ends = await readEnds(
    db,
    q,
    memberships.map((m) => m.id),
  );
  const endOf = new Map(ends.map((e) => [e.membership_id, e]));
  const inForce = memberships.filter((m) => {
    const end = endOf.get(m.id)?.ended_on;
    if (!q.asOf) return !end;
    return m.effective_from <= q.asOf && (!end || end >= q.asOf);
  });
  const placements = await readPlacements(db, q, [
    ...new Set(inForce.map((m) => m.cohort_version_id)),
  ]);

  const facts = none();
  for (const m of inForce) {
    const academicYearId = yearOf.get(m.calendar_version_id);
    if (!academicYearId) continue;
    const common = {
      membershipId: m.id,
      learnerId: m.learner_id,
      academicYearId,
      cohortVersionId: m.cohort_version_id,
      effectiveFrom: m.effective_from,
    };
    const section = placements.get(m.cohort_version_id);
    if (!section?.classes) {
      facts.unplaced.push(common);
      continue;
    }
    facts.placed.push({
      ...common,
      classSectionId: section.id,
      classId: section.classes.id,
      sectionName: section.name,
      className: section.classes.name,
      gradeLevelId: section.classes.grade_level_id,
    });
  }
  facts.superseded = supersededYears(
    memberships,
    yearOf,
    facts,
    (id) => endOf.get(id)?.created_at,
    q.beganBy ?? q.asOf,
  );
  return facts;
}

const yearKey = (m: SupersededYear) => `${m.learnerId}:${m.academicYearId}`;

/**
 * A learner-year is owned by the membership store when a membership of it is
 * placed, or when it has only ended memberships. While one is in force but
 * unplaced, the legacy row is still read: no learner drops out because a
 * cohort is not linked yet. A membership that begins after the day or term
 * being read owns nothing there.
 */
function supersededYears(
  memberships: Awaited<ReturnType<typeof readMemberships>>,
  yearOf: ReadonlyMap<string, string>,
  facts: MembershipFacts,
  endRecordedAt: (membershipId: string) => Date | undefined,
  readUpTo?: Date,
): SupersededYear[] {
  const begun = (from: Date) => !readUpTo || from <= readUpTo;
  const placed = new Set(
    facts.placed.filter((m) => begun(m.effectiveFrom)).map(yearKey),
  );
  const unplaced = new Set(facts.unplaced.map(yearKey));
  const owned = new Map<string, SupersededYear>();
  for (const m of memberships) {
    const academicYearId = yearOf.get(m.calendar_version_id);
    if (!academicYearId || !begun(m.effective_from)) continue;
    const year = { learnerId: m.learner_id, academicYearId };
    const key = yearKey(year);
    if (placed.has(key)) owned.set(key, year);
    else if (!unplaced.has(key)) {
      // Only ended memberships: the latest recorded end bounds what is hidden.
      const known = owned.get(key)?.endedAt;
      const end = endRecordedAt(m.id);
      const endedAt = known && (!end || known > end) ? known : end;
      owned.set(key, { ...year, endedAt });
    }
  }
  return [...owned.values()];
}

/**
 * Ids of the learners that are live pupils of the school. On a dated read a
 * learner removed after that day still counts.
 */
export async function liveLearnerIds(
  db: MembershipReader,
  q: SchoolScope & { asOf?: Date },
  learnerIds: readonly string[],
): Promise<Set<string>> {
  if (!hasMembershipStore(db) || learnerIds.length === 0) return new Set();
  const ids = [...new Set(learnerIds)];
  const rows = await db.students.findMany({
    where: {
      tenant_id: q.tenantId,
      organization_id: q.organizationId,
      ...(q.asOf
        ? { OR: [{ deleted_at: null }, { deleted_at: { gte: q.asOf } }] }
        : { deleted_at: null }),
      id: { in: ids },
    },
    select: { id: true },
    take: ids.length,
  });
  return new Set(rows.map((r) => r.id));
}
