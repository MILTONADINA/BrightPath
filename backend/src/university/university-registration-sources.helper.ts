import { findSemester } from './school-semester.helper';
import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  UNIVERSITY_COMPLETE_READ,
  idCursorArgs,
} from './university-complete-reads.helper';
import type { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';

type Leaf = { tenant_id: string; organization_id: string };

export interface OfferingCourse {
  offeringId: string;
  code: string;
}

export interface CourseRule {
  code: string;
  version: number;
  prerequisites: string[];
  corequisites: string[];
  loadUnits: Record<string, number>;
}

/** Courses of the offerings, the learner's other held offerings in the term, and their rules. */
export interface RegistrationSources {
  /** null: no policy version is configured for the school. */
  loadLimits: Record<string, number> | null;
  /** The effective policy version read; null when none is configured. */
  policyVersion?: number | null;
  /** The accommodation authority the effective policy names; null when none. */
  accommodationAuthority?: string | null;
  catalogueLive: number;
  achievementCount: number;
  /** Slotted offering publications of the school; changes when a timetable is published. */
  timetableCount: number;
  held: OfferingCourse[];
  requested: OfferingCourse[];
  rules: Map<string, CourseRule>;
  slots: Map<string, { start: Date; end: Date }>;
  passedCodes: Set<string>;
}

function numberRecord(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
  }
  return out;
}

/** Everything the predicates and live versions need, read inside the caller's transaction. */
export async function loadRegistrationSources(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  studentId: string,
  term: { academic_year_id: string; semester: number },
  requestedRows: Array<{ id: string; courses: { course_code: string } }>,
  today: Date,
): Promise<RegistrationSources> {
  const heldReservations = await readCompleteSet(
    'the held reservations of the learner',
    (take, cursorId) =>
      tx.tertiary_course_reservations.findMany({
        where: {
          tenant_id: leaf.tenant_id,
          student_id: studentId,
          outcome: 'reserved',
        },
        select: { id: true, offering_id: true },
        orderBy: { id: 'asc' },
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
  const heldRows = heldReservations.length
    ? await tx.course_offerings.findMany({
        where: {
          ...leaf,
          id: { in: heldReservations.map((r) => r.offering_id) },
          ...term,
        },
        select: { id: true, courses: { select: { course_code: true } } },
        // offering ids are unique: at most one row per held reservation.
        take: heldReservations.length,
      })
    : [];
  const requested = requestedRows.map((r) => ({
    offeringId: r.id,
    code: r.courses.course_code,
  }));
  const held = heldRows.map((r) => ({
    offeringId: r.id,
    code: r.courses.course_code,
  }));
  const ids = [...requested, ...held].map((o) => o.offeringId);
  const codes = [...new Set([...requested, ...held].map((o) => o.code))];
  const [
    policy,
    catalogue,
    achievementCount,
    versions,
    publications,
    timetableCount,
  ] = await Promise.all([
    tx.tertiary_registration_policies.findFirst({
      where: { ...leaf, effective_from: { lte: today } },
      orderBy: { version: 'desc' },
    }),
    tx.tertiary_catalogue_publications.findFirst({
      where: leaf,
      orderBy: { publication_version: 'desc' },
      select: { publication_version: true },
    }),
    tx.tertiary_achievement_evidence.count({
      where: { ...leaf, student_id: studentId },
    }),
    readCompleteSet(
      'the course versions of the requested courses',
      (take, cursorId) =>
        tx.tertiary_course_versions.findMany({
          where: { ...leaf, course_key: { in: codes } },
          orderBy: [{ version: 'desc' }, { id: 'asc' }],
          take,
          ...idCursorArgs(cursorId),
        }),
      UNIVERSITY_COMPLETE_READ,
    ),
    tx.tertiary_offering_publications.findMany({
      where: { ...leaf, offering_id: { in: ids } },
      select: { offering_id: true, slot_starts_at: true, slot_ends_at: true },
      // unique (tenant_id, offering_id): one publication per offering.
      take: ids.length,
    }),
    tx.tertiary_offering_publications.count({
      where: { ...leaf, slot_starts_at: { not: null } },
    }),
  ]);
  const rules = new Map<string, CourseRule>();
  for (const v of versions) {
    if (rules.has(v.course_key)) continue;
    rules.set(v.course_key, {
      code: v.course_key,
      version: v.version,
      prerequisites: v.prerequisites,
      corequisites: v.corequisites,
      loadUnits: numberRecord(v.load_units),
    });
  }
  const coreqKeys = [...rules.values()].flatMap((r) => r.corequisites);
  const passed = coreqKeys.length
    ? await readCompleteSet(
        'the passed achievement evidence of the learner',
        (take, cursorId) =>
          tx.tertiary_achievement_evidence.findMany({
            where: {
              ...leaf,
              student_id: studentId,
              course_key: { in: coreqKeys },
            },
            select: {
              id: true,
              course_key: true,
              achievement_version: true,
              grade_state: true,
              passed: true,
            },
            orderBy: { id: 'asc' },
            take,
            ...idCursorArgs(cursorId),
          }),
        UNIVERSITY_COMPLETE_READ,
      )
    : [];
  const slots = new Map<string, { start: Date; end: Date }>();
  for (const p of publications) {
    if (p.slot_starts_at && p.slot_ends_at) {
      slots.set(p.offering_id, {
        start: p.slot_starts_at,
        end: p.slot_ends_at,
      });
    }
  }
  return {
    loadLimits: policy ? numberRecord(policy.load_limits) : null,
    policyVersion: policy?.version ?? null,
    accommodationAuthority: policy?.accommodation_authority ?? null,
    catalogueLive: catalogue?.publication_version ?? 0,
    achievementCount,
    timetableCount,
    held,
    requested,
    rules,
    slots,
    passedCodes: latestPassed(passed),
  };
}

/** The learner, the semester window and the requested active offerings of the term. */
export async function loadSubmitRows(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: Pick<
    SubmitTertiaryRegistrationDto,
    'student_id' | 'academic_year_id' | 'semester'
  >,
  requested: string[],
) {
  const [student, offerings] = await Promise.all([
    tx.students.findFirst({
      where: { id: dto.student_id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true, current_status: true },
    }),
    tx.course_offerings.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: requested },
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        is_active: true,
      },
      // offering ids are unique: at most one row per requested id.
      take: requested.length,
      select: {
        id: true,
        organization_id: true,
        max_enrollment: true,
        courses: { select: { course_code: true } },
      },
    }),
  ]);
  const school = offerings[0]?.organization_id;
  const semester =
    school &&
    student?.organization_id === school &&
    offerings.every((row) => row.organization_id === school)
      ? await findSemester(tx, tenantId, school, {
          academic_year_id: dto.academic_year_id,
          semester_number: dto.semester,
        })
      : null;
  return { student, semester, offerings };
}

/** A correction supersedes: only the newest version of each course decides. */
function latestPassed(
  rows: {
    course_key: string;
    achievement_version: number;
    grade_state: string;
    passed: boolean;
  }[],
): Set<string> {
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const seen = latest.get(row.course_key);
    if (!seen || row.achievement_version > seen.achievement_version) {
      latest.set(row.course_key, row);
    }
  }
  return new Set(
    [...latest.values()]
      .filter((r) => r.passed && r.grade_state === 'published')
      .map((r) => r.course_key),
  );
}
