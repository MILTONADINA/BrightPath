import type { Prisma } from '@prisma/client';
import {
  readCompleteSet,
  type CompleteReadBudget,
} from '../common/complete-read.helper';

/**
 * Complete (keyset-batched) reads for university validation / decision inputs.
 * A plain `take` would silently truncate the set a rule decides over, so each
 * read walks to exhaustion and throws past the ceiling (INV-TRUTH-004/006).
 */
export const UNIVERSITY_READ_BUDGET: CompleteReadBudget = {
  pageSize: 500,
  ceiling: 20000,
};

type Tx = Prisma.TransactionClient;
type Leaf = { tenant_id: string; organization_id: string };

export function readSchoolCourseVersions(tx: Tx, leaf: Leaf) {
  return readCompleteSet(
    'course versions in the school',
    (take, cursorId) =>
      tx.tertiary_course_versions.findMany({
        where: leaf,
        select: {
          id: true,
          course_key: true,
          organization_id: true,
          version: true,
          prerequisites: true,
          corequisites: true,
          equivalencies: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readCourseVersionsElsewhere(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  courseKeys: string[],
) {
  return readCompleteSet(
    'referenced course versions in other schools',
    (take, cursorId) =>
      tx.tertiary_course_versions.findMany({
        where: {
          tenant_id: tenantId,
          course_key: { in: courseKeys },
          organization_id: { not: organizationId },
        },
        select: { id: true, course_key: true, organization_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readTenantCourseVersions(
  tx: Tx,
  tenantId: string,
  courseKeys: string[],
) {
  return readCompleteSet(
    'component course versions in the tenant',
    (take, cursorId) =>
      tx.tertiary_course_versions.findMany({
        where: { tenant_id: tenantId, course_key: { in: courseKeys } },
        select: { id: true, course_key: true, organization_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readSchoolProgrammeVersions(
  tx: Tx,
  tenantId: string,
  organizationId: string,
) {
  return readCompleteSet(
    'programme versions in the school',
    (take, cursorId) =>
      tx.tertiary_programme_versions.findMany({
        where: { tenant_id: tenantId, organization_id: organizationId },
        select: {
          id: true,
          programme_key: true,
          organization_id: true,
          version: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readManifestCourseDrafts(tx: Tx, leaf: Leaf, keys: string[]) {
  return readCompleteSet(
    'course drafts named in the manifest',
    (take, cursorId) =>
      tx.tertiary_course_versions.findMany({
        where: { ...leaf, course_key: { in: keys } },
        select: { id: true, course_key: true, actor_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readManifestProgrammeDrafts(
  tx: Tx,
  leaf: Leaf,
  keys: string[],
) {
  return readCompleteSet(
    'programme drafts named in the manifest',
    (take, cursorId) =>
      tx.tertiary_programme_versions.findMany({
        where: { ...leaf, programme_key: { in: keys } },
        select: { id: true, programme_key: true, actor_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readLecturerAssignments(tx: Tx, leaf: Leaf, staffId: string) {
  return readCompleteSet(
    'lecturer assignments',
    (take, cursorId) =>
      tx.tertiary_lecturer_assignments.findMany({
        where: { ...leaf, staff_id: staffId },
        select: {
          id: true,
          organization_id: true,
          offering_id: true,
          credit_hundredths: true,
          contact_hundredths: true,
          ended_at: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export function readLecturerQualifications(
  tx: Tx,
  leaf: Leaf,
  staffIds: string[],
  programmeKey: string,
  today: Date,
) {
  return readCompleteSet(
    'lecturer qualifications',
    (take, cursorId) =>
      tx.tertiary_lecturer_qualifications.findMany({
        where: {
          ...leaf,
          staff_id: { in: staffIds },
          programme_key: programmeKey,
          effective_from: { lte: today },
          withdrawn_at: null,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}

export async function readAchievementEvidence(
  tx: Tx,
  leaf: Leaf,
  studentId: string,
  courseKeys: string[],
) {
  const rows = await readCompleteSet(
    'achievement evidence versions',
    (take, cursorId) =>
      tx.tertiary_achievement_evidence.findMany({
        where: {
          ...leaf,
          student_id: studentId,
          course_key: { in: courseKeys },
          withdrawn_at: null,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  // Newest achievement version first (the keyset walk itself orders by id).
  return rows.sort((a, b) => b.achievement_version - a.achievement_version);
}

export function readPublishedOfferings(
  tx: Tx,
  leaf: Leaf,
  programmeKey: string,
  periodKey: string,
) {
  return readCompleteSet(
    'published offerings for the programme and period',
    (take, cursorId) =>
      tx.tertiary_offering_publications.findMany({
        where: { ...leaf, programme_key: programmeKey, period_key: periodKey },
        // (tenant_id, offering_id) is unique, so this order is total for the cursor.
        orderBy: { offering_id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
}
