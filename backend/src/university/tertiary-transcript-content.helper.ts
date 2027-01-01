/**
 * J073 FR-030: the course transcript of one learner at one school, from course
 * grades a published exam result wrote, in published semesters only. It states
 * no GPA, standing or official authority.
 */
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export interface TranscriptLine {
  course_code: string;
  course_name: string;
  period_key: string;
  period_start: string;
  period_end: string;
  mark: string | null;
  passed: boolean;
}

export interface TranscriptContent {
  student_id: string;
  admission_number: string;
  learner_name: string;
  lines: TranscriptLine[];
}

/** A learner's course history is small; a larger one is refused, not cut. */
const MAX_LINES = 400;

const day = (value: Date) => value.toISOString().slice(0, 10);

export async function buildTranscript(
  db: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  studentId: string,
): Promise<TranscriptContent | null> {
  const student = await db.students.findFirst({
    where: { ...leaf, id: studentId, deleted_at: null },
    select: { admission_number: true, first_name: true, last_name: true },
  });
  if (!student) return null;
  const evidence = await db.tertiary_achievement_evidence.findMany({
    where: { ...leaf, student_id: studentId, grade_state: 'published' },
    orderBy: [{ achievement_version: 'desc' }, { id: 'asc' }],
    take: MAX_LINES + 1,
  });
  if (evidence.length > MAX_LINES) {
    throw new RangeError('The course history is too large for one transcript');
  }
  const newest = new Map<string, (typeof evidence)[number]>();
  for (const row of evidence) {
    if (row.enrolment_id && !newest.has(row.enrolment_id)) {
      newest.set(row.enrolment_id, row);
    }
  }
  const lines: TranscriptLine[] = [];
  for (const [enrolmentId, row] of newest) {
    const line = await lineOf(db, leaf, enrolmentId);
    if (line) {
      lines.push({
        ...line,
        mark: row.mark === null ? null : Number(row.mark).toFixed(2),
        passed: row.passed,
      });
    }
  }
  lines.sort(
    (a, b) =>
      a.period_start.localeCompare(b.period_start) ||
      a.course_code.localeCompare(b.course_code),
  );
  return {
    student_id: studentId,
    admission_number: student.admission_number,
    learner_name: `${student.first_name} ${student.last_name}`,
    lines,
  };
}

/** The course and published semester of one enrolment; null when unpublished. */
async function lineOf(
  db: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  enrolmentId: string,
) {
  const enrolment = await db.tertiary_course_enrolments.findFirst({
    where: { ...leaf, id: enrolmentId },
    select: { offering_id: true },
  });
  if (!enrolment) return null;
  const offering = await db.course_offerings.findFirst({
    where: { ...leaf, id: enrolment.offering_id },
    select: {
      academic_year_id: true,
      semester: true,
      courses: { select: { course_code: true, course_name: true } },
    },
  });
  if (!offering) return null;
  const semester = await db.semesters.findFirst({
    where: {
      tenant_id: leaf.tenant_id,
      academic_year_id: offering.academic_year_id,
      semester_number: offering.semester,
    },
    select: { id: true },
  });
  if (!semester) return null;
  const published = await db.tertiary_semester_links.findFirst({
    where: { ...leaf, semester_id: semester.id },
    select: { period_key: true, start_date: true, end_date: true },
  });
  if (!published) return null;
  return {
    course_code: offering.courses.course_code,
    course_name: offering.courses.course_name,
    period_key: published.period_key,
    period_start: day(published.start_date),
    period_end: day(published.end_date),
  };
}

/** The transcript, or 404 where the learner is not at this school. */
export async function transcriptOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  studentId: string,
): Promise<TranscriptContent> {
  const content = await buildTranscript(
    tx,
    { tenant_id: tenantId, organization_id: organizationId },
    studentId,
  );
  if (!content) throw new NotFoundException('Learner not found');
  return content;
}
