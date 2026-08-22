import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';

const COMPLETE_READ_PAGE_SIZE = 1000;

/** Relations pulled onto every submission read (student + parent assignment). */
export const submissionInclude = {
  students: {
    select: {
      id: true,
      admission_number: true,
      profiles: { select: { id: true, full_name: true, email: true } },
    },
  },
  lms_assignments: {
    select: {
      id: true,
      title: true,
      description: true,
      due_date: true,
      max_score: true,
      class_id: true,
      subject_id: true,
      is_published: true,
      created_by: true,
    },
  },
} satisfies Prisma.assignment_submissionsInclude;

export type SubmissionRow = Prisma.assignment_submissionsGetPayload<{
  include: typeof submissionInclude;
}>;
export type FileRow = Prisma.submission_filesGetPayload<object>;

export interface AssignmentCompleteReadPage {
  cursor?: { id: string };
  skip?: number;
  take: number;
}

/**
 * Exhaust a stable keyset query before its rows are filtered or reduced.
 * INV-TRUTH-004: a full page is not a completeness signal; only a short page
 * proves the caller has followed the cursor through the authoritative set.
 */
export async function exhaustAssignmentCursorPages<T extends { id: string }>(
  readPage: (page: AssignmentCompleteReadPage) => Promise<T[]>,
  nestedRowWeight: (row: T) => number = () => 0,
): Promise<T[]> {
  const complete: T[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;

  for (;;) {
    const rows = await readPage({
      ...createdAtCursorArgs(cursor),
      take: COMPLETE_READ_PAGE_SIZE,
    });
    const incomingRows = materializedPageWeight(rows, nestedRowWeight);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'assignment-submission completeness read',
    );
    materializedRows += incomingRows;
    complete.push(...rows);
    if (rows.length < COMPLETE_READ_PAGE_SIZE) return complete;
    cursor = { id: rows[rows.length - 1].id };
  }
}
