import type { Prisma, university_qualification_facts } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { UNIVERSITY_READ_BUDGET } from '../university-catalogue-reads.helper';
import type { QualificationFamily } from './qualification-contract';
import { programmesListing } from './qualification-rule.helper';

/**
 * What registration and publication read: the newest version of each
 * (programme, subject, criterion, course of the rule) stream. Legacy tertiary_* rows are not read
 * (PROVISIONAL: nothing writes them, so this only admits less).
 */
export async function latestQualificationFacts(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  family: QualificationFamily,
  where: {
    subject_id?: string | { in: string[] };
    criterion?: { in: string[] };
  },
  programmeId?: string,
): Promise<university_qualification_facts[]> {
  const rows = await readCompleteSet(
    'qualification records',
    (take, cursorId) =>
      tx.university_qualification_facts.findMany({
        where: {
          ...where,
          ...(programmeId ? { programme_id: programmeId } : {}),
          tenant_id: leaf.tenant_id,
          organization_id: leaf.organization_id,
          family,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  const latest = new Map<string, university_qualification_facts>();
  for (const row of rows) {
    const key = `${row.programme_id}|${row.subject_id}|${row.criterion}|${row.rule_course_key}`;
    if ((latest.get(key)?.version ?? 0) < row.version) latest.set(key, row);
  }
  return [...latest.values()];
}

export const isCurrentlyAccepted = (
  row: university_qualification_facts,
  now: Date,
): boolean =>
  row.state === 'accepted' &&
  row.effective_from <= now &&
  row.effective_to > now;

type Leaf = { tenant_id: string; organization_id: string };

/** J151: admitted while a current accepted record names the provider code. */
export async function providerAdmitted(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  code: string,
  _today: Date,
): Promise<boolean> {
  const rows = await latestQualificationFacts(tx, leaf, 'delivery_provider', {
    criterion: { in: [code] },
  });
  const now = new Date();
  return rows.some((row) => isCurrentlyAccepted(row, now));
}

/** J150: the current accepted lecturers of the programme behind a programme key. */
export async function readLecturerQualifications(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  staffIds: string[],
  programmeKey: string,
  _today: Date,
) {
  const version = await tx.tertiary_programme_versions.findFirst({
    where: { ...leaf, programme_key: programmeKey },
    orderBy: { version: 'desc' },
    select: { academic_program_id: true },
  });
  // A version with no academic programme record qualifies nobody.
  if (!version?.academic_program_id) return [];
  const rows = await latestQualificationFacts(
    tx,
    leaf,
    'lecturer_qualification',
    { subject_id: { in: staffIds } },
    version.academic_program_id,
  );
  const now = new Date();
  return rows
    .filter((row) => isCurrentlyAccepted(row, now))
    .map((row) => ({
      staff_id: row.subject_id,
      effective_to: row.effective_to,
    }));
}

/**
 * J155: a revoked or expired record is no evidence; a rejected one never passes,
 * and an unpublished or corrected source still asks for an appeal.
 */
export async function readAchievementEvidence(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  studentId: string,
  courseKeys: string[],
) {
  const rows = await latestQualificationFacts(tx, leaf, 'achievement', {
    subject_id: studentId,
    criterion: { in: courseKeys },
  });
  const now = new Date();
  return rows
    .filter((row) => row.state !== 'revoked' && row.effective_to > now)
    .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
    .map((row) => ({
      course_key: row.criterion,
      achievement_version: row.version,
      grade_state: row.grade_state as 'published' | 'unpublished',
      passed: row.state === 'accepted' && row.passed === true,
      transfer_equivalency_id:
        row.source_kind === 'published_result' ? null : row.source_id,
      transfer_corrected: row.transfer_corrected === true,
    }));
}

/**
 * J156: waivers recorded for exactly this course's rule version. An approval
 * lapses with the achievement record it rests on, and counts only while every
 * programme that lists the course has its own.
 */
export async function readPrerequisiteWaivers(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  studentId: string,
  rule: { courseKey: string; version: number; prerequisites: string[] },
) {
  const now = new Date();
  const recorded = (
    await latestQualificationFacts(tx, leaf, 'prerequisite_waiver', {
      subject_id: studentId,
      criterion: { in: rule.prerequisites },
    })
  ).filter(
    (row) =>
      row.rule_course_key === rule.courseKey &&
      row.rule_version === rule.version &&
      row.state !== 'revoked' &&
      row.effective_to > now,
  );
  if (!recorded.length) return [];
  const standing = new Set(
    (
      await latestQualificationFacts(tx, leaf, 'achievement', {
        subject_id: studentId,
      })
    )
      .filter((row) => isCurrentlyAccepted(row, now))
      .map((row) => row.id),
  );
  const programmes = await programmesListing(tx, leaf, rule.courseKey);
  return [...new Set(recorded.map((row) => row.criterion))].map((criterion) => {
    const covered = new Set(
      recorded
        .filter(
          (row) =>
            row.criterion === criterion &&
            row.state === 'accepted' &&
            standing.has(row.evidence_id ?? ''),
        )
        .map((row) => row.programme_id),
    );
    return {
      course_key: criterion,
      rule_version: rule.version,
      approved:
        programmes.length > 0 &&
        programmes.every((id) => id !== null && covered.has(id)),
    };
  });
}
