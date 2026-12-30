/**
 * Feature 55 GR-09: the national exam results in force for a tenant and year.
 * For a learner and subject the latest publication decides: it replaces any
 * legacy row, or removes it when it is a withdrawal. A draft is never read.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  contentGuard,
  isCount,
  isText,
  nullable,
  oneOf,
  storedContent,
} from '../release-control/governed/governed.content';
import type { KcseRow } from './kcse-analytics-scope.helper';

export const EXAM_RESULT_FAMILY = 'national_exam_result';

export interface ExamResultContent {
  action: 'RECORD' | 'WITHDRAW';
  studentId: string;
  subjectId: string;
  year: number;
  meanScore: number | null;
  grade: string | null;
  points: number | null;
  stream: string | null;
}

export const isExamResultContent = contentGuard<ExamResultContent>({
  action: oneOf('RECORD', 'WITHDRAW'),
  studentId: isText,
  subjectId: isText,
  year: isCount,
  meanScore: nullable(isCount),
  grade: nullable(isText),
  points: nullable(isCount),
  stream: nullable(isText),
});

export const examResultKey = (
  year: number,
  studentId: string,
  subjectId: string,
) => `${year}|${studentId}|${subjectId}`;

/** Learner-and-subject keys a publication decided, and the rows it records. */
export interface GovernedKcse {
  decided: Set<string>;
  rows: KcseRow[];
}

export type GovernedKcseRows = (
  tenantId: string,
  year: number,
) => Promise<GovernedKcse>;

export const NO_GOVERNED_KCSE: GovernedKcseRows = () =>
  Promise.resolve({ decided: new Set(), rows: [] });

/** Binding token for the analytics service; unbound means legacy rows only. */
export const GOVERNED_KCSE_ROWS = Symbol('GOVERNED_KCSE_ROWS');

export function governedKcseRows(prisma: PrismaService): GovernedKcseRows {
  return async (tenantId, year) => {
    // All schools of the tenant: the caller's student scope is applied after.
    const published = await prisma.school_record_drafts.findMany({
      // prisma-scan-allow-unbounded: full-cohort aggregation, like the legacy
      // read; a partial cohort would give wrong means.
      where: {
        tenant_id: tenantId,
        family: EXAM_RESULT_FAMILY,
        record_key: { startsWith: `${year}|` },
        publication: { is: { published_at: { lte: new Date() } } },
      },
      include: { publication: true, exam_result: true },
      orderBy: { version: 'asc' },
    });
    const latest = new Map<string, (typeof published)[number]>();
    const at = (row: (typeof published)[number]) =>
      row.publication?.published_at.getTime() ?? 0;
    for (const row of published) {
      const current = latest.get(row.record_key);
      if (!current || at(row) >= at(current)) latest.set(row.record_key, row);
    }
    const rows: KcseRow[] = [];
    for (const row of latest.values()) {
      const c = row.exam_result;
      // The database keeps one for every draft; a half-record fails the read.
      if (!c) throw new Error('GOVERNED_CONTENT_INVALID: unreadable record');
      if (c.action !== 'RECORD') continue;
      rows.push({
        student_id: c.student_id,
        subject_id: c.subject_id,
        mean_score:
          c.mean_score === null ? null : new Prisma.Decimal(c.mean_score),
        grade: c.grade,
        points: c.points,
        stream: c.stream,
      });
    }
    return { decided: new Set(latest.keys()), rows };
  };
}
