import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';

/** Shared fixtures for the FR-030/FR-031/FR-032/US-31.7 behaviour specs. */

export const TENANT = '00000000-0000-4000-8000-0000000000a1';
export const SCHOOL_A = '00000000-0000-4000-8000-0000000000b1';
export const SCHOOL_B = '00000000-0000-4000-8000-0000000000b2';
export const STUDENT = '00000000-0000-4000-8000-0000000000c1';
export const TERM = '00000000-0000-4000-8000-0000000000d1';
export const SECTION = '00000000-0000-4000-8000-0000000000e1';
export const ACTOR = '00000000-0000-4000-8000-0000000000f1';

export const SCOPE = { tenantId: TENANT, organizationId: SCHOOL_A };
export const TARGET = {
  studentId: STUDENT,
  termId: TERM,
  classSectionId: SECTION,
};

export function gradeRow(
  id: string,
  overrides: Partial<{
    marks: string;
    letter: string | null;
    published: boolean;
    org: string | null;
    updatedAt: string;
  }> = {},
) {
  return {
    id,
    marks_obtained: new Prisma.Decimal(overrides.marks ?? '72.50'),
    max_marks: 100,
    percentage: new Prisma.Decimal('72.50'),
    letter_grade: overrides.letter === undefined ? 'B' : overrides.letter,
    remarks: 'Good progress',
    updated_at: new Date(overrides.updatedAt ?? '2026-11-01T08:00:00.000Z'),
    subjects: { name: `Subject ${id.slice(-1)}` },
    assessments: {
      id: `${id.slice(0, -1)}9`,
      name: 'End of term',
      is_published: overrides.published ?? true,
      deleted_at: null,
      organization_id: overrides.org === undefined ? SCHOOL_A : overrides.org,
    },
  };
}

export const GRADE_1 = '00000000-0000-4000-8000-000000000101';
export const GRADE_2 = '00000000-0000-4000-8000-000000000102';

/** A transaction/prisma double for the source reads. */
export function sourceDb(rows: unknown[], pendingRevisions = 0, policy = true) {
  return {
    grades: { findMany: jest.fn().mockResolvedValue(rows) },
    grade_revisions: { count: jest.fn().mockResolvedValue(pendingRevisions) },
    grading_systems: {
      findFirst: jest.fn().mockResolvedValue(
        policy
          ? {
              id: '00000000-0000-4000-8000-000000000201',
              system_type: 'percentage',
              grade_ranges: [{ min: 70, letter: 'B' }],
              updated_at: new Date('2026-09-01T00:00:00.000Z'),
            }
          : null,
      ),
    },
  };
}

export async function domainCode(
  work: () => unknown,
): Promise<string | undefined> {
  try {
    await work();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}
