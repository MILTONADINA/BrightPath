import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  RecordBoundaryDb,
  recordDigest,
  recordNotFound,
} from '../record-boundary-common.helper';
import { REPORT_CARD_SOURCE_MAX } from './report-card-issue-policy.helper';

/**
 * Exact published sources of one learner-term report card (FR-030, FR-031).
 * Grades carry no school column, so every read is bound by the tenant, the
 * learner already resolved inside the school, and the assessment's own school.
 */

export interface ReportCardScope {
  tenantId: string;
  organizationId: string;
}

export interface ReportCardTarget {
  studentId: string;
  termId: string;
  classSectionId: string;
}

export interface ReportCardSourceGrade {
  id: string;
  digest: string;
  subject: string | null;
  assessment: string | null;
  marks_obtained: string;
  max_marks: number;
  percentage: string | null;
  letter_grade: string | null;
  remarks: string | null;
}

export interface ReportCardSources {
  grades: ReportCardSourceGrade[];
  policyDigest: string;
  gradingSystemId: string;
}

type SourceDb = Pick<
  RecordBoundaryDb,
  'grades' | 'grade_revisions' | 'grading_systems'
>;

const SOURCE_SELECT = {
  id: true,
  marks_obtained: true,
  max_marks: true,
  percentage: true,
  letter_grade: true,
  remarks: true,
  updated_at: true,
  subjects: { select: { name: true } },
  assessments: {
    select: {
      id: true,
      name: true,
      is_published: true,
      deleted_at: true,
      organization_id: true,
    },
  },
} satisfies Prisma.gradesSelect;

type SourceRow = Prisma.gradesGetPayload<{ select: typeof SOURCE_SELECT }>;

function notPublished(message: string): DomainException {
  return new DomainException(
    ErrorCode.REPORT_CARD_ISSUE_SOURCE_NOT_PUBLISHED,
    message,
  );
}

/** The exact version digest of one grade row (value, outcome and last write). */
export function gradeVersionDigest(row: SourceRow): string {
  return recordDigest({
    id: row.id,
    assessment_id: row.assessments.id,
    marks_obtained: row.marks_obtained.toString(),
    max_marks: row.max_marks,
    letter_grade: row.letter_grade,
    remarks: row.remarks,
    updated_at: row.updated_at.toISOString(),
  });
}

/**
 * Load every published grade of the learner-term-cohort. An unpublished, deleted
 * or under-revision source refuses; a grade whose assessment is filed under
 * another school is answered as not found (non-disclosing).
 */
export async function loadReportCardSources(
  db: SourceDb,
  scope: ReportCardScope,
  target: ReportCardTarget,
): Promise<ReportCardSources> {
  const rows = await db.grades.findMany({
    where: {
      tenant_id: scope.tenantId,
      student_id: target.studentId,
      term_id: target.termId,
      class_section_id: target.classSectionId,
      deleted_at: null,
      withdrawn_at: null,
    },
    select: SOURCE_SELECT,
    orderBy: { id: 'asc' },
    take: REPORT_CARD_SOURCE_MAX + 1,
  });
  if (rows.length === 0)
    throw notPublished('No published grades for this report card');
  if (rows.length > REPORT_CARD_SOURCE_MAX) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_ISSUE_RENDER_INCOMPLETE,
      'The report card exceeds the source bound and cannot be rendered completely',
    );
  }
  for (const row of rows) {
    if (row.assessments.organization_id !== scope.organizationId)
      throw recordNotFound();
    if (!row.assessments.is_published || row.assessments.deleted_at) {
      throw notPublished('A source assessment is not published');
    }
  }
  const pending = await db.grade_revisions.count({
    where: {
      tenant_id: scope.tenantId,
      grade_id: { in: rows.map((row) => row.id) },
      status: 'PENDING',
    },
  });
  if (pending > 0)
    throw notPublished('A source grade has a pending correction');

  const policy = await db.grading_systems.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      is_active: true,
      is_default: true,
    },
    select: {
      id: true,
      system_type: true,
      grade_ranges: true,
      updated_at: true,
    },
  });
  if (!policy) throw notPublished('No active grading policy for this school');

  return {
    grades: rows.map(toSourceGrade),
    gradingSystemId: policy.id,
    policyDigest: recordDigest({
      id: policy.id,
      system_type: policy.system_type,
      grade_ranges: policy.grade_ranges ?? null,
      updated_at: policy.updated_at?.toISOString() ?? null,
    }),
  };
}

function toSourceGrade(row: SourceRow): ReportCardSourceGrade {
  return {
    id: row.id,
    digest: gradeVersionDigest(row),
    subject: row.subjects.name,
    assessment: row.assessments.name,
    marks_obtained: row.marks_obtained.toString(),
    max_marks: row.max_marks,
    percentage: row.percentage?.toString() ?? null,
    letter_grade: row.letter_grade,
    remarks: row.remarks,
  };
}

/** Sorted digests: the source binding of the issue. */
export function sourceDigestList(sources: ReportCardSources): string[] {
  return sources.grades.map((grade) => grade.digest).sort();
}

/**
 * Inside the issue transaction: the sources must still be exactly what was
 * rendered. Any change (a grade saved mid-render, a new or removed grade, an
 * unpublished assessment, a policy change) fails the issue (FR-031).
 */
export async function assertSourcesUnchanged(
  db: SourceDb,
  scope: ReportCardScope,
  target: ReportCardTarget,
  rendered: { sourceDigests: string[]; policyDigest: string },
): Promise<void> {
  let current: ReportCardSources;
  try {
    current = await loadReportCardSources(db, scope, target);
  } catch (error) {
    if (error instanceof DomainException) throw sourceChanged();
    throw error;
  }
  const digests = sourceDigestList(current);
  const same =
    current.policyDigest === rendered.policyDigest &&
    digests.length === rendered.sourceDigests.length &&
    digests.every((digest, i) => digest === rendered.sourceDigests[i]);
  if (!same) throw sourceChanged();
}

function sourceChanged(): DomainException {
  return new DomainException(
    ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED,
    'A source changed while the report card was rendered; nothing was issued',
  );
}
