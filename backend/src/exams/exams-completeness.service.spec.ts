import { ExamsCompletenessService } from './exams-completeness.service';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';

async function buildService(prisma: object) {
  const module = await Test.createTestingModule({
    providers: [
      ExamsCompletenessService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return module.get(ExamsCompletenessService);
}

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

// R44: getMissingGrades must derive the graded set from the FULL grade set, not
// a take:100 sample — else a genuinely-graded student past the cap is wrongly
// reported as ungraded.
describe('ExamsCompletenessService.getMissingGrades (R44 — full-set)', () => {
  async function makeService(prismaOver: Record<string, unknown> = {}) {
    const prisma = {
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 'sub1' }) },
      class_sections: { findFirst: jest.fn().mockResolvedValue({ id: 'cs1' }) },
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ term_id: 'term-tagged' }),
      },
      grades: { groupBy: jest.fn().mockResolvedValue([]) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      ...prismaOver,
    };
    return { service: await buildService(prisma), prisma };
  }

  it('uses groupBy (full graded set) and lists only ungraded students', async () => {
    const { service, prisma } = await makeService({
      grades: {
        // s1 + s3 graded — s3 stands in for a row that a 100-sample could drop.
        groupBy: jest
          .fn()
          .mockResolvedValue([{ student_id: 's1' }, { student_id: 's3' }]),
      },
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'e1',
            student_id: 's1',
            students: {
              admission_number: 'A1',
              profiles: { full_name: 'Ada' },
            },
          },
          {
            id: 'e2',
            student_id: 's2',
            students: {
              admission_number: 'A2',
              profiles: { full_name: 'Bob' },
            },
          },
          {
            id: 'e3',
            student_id: 's3',
            students: {
              admission_number: 'A3',
              profiles: { full_name: 'Cid' },
            },
          },
        ]),
      },
    });
    const missing = await service.getMissingGrades(
      't1',
      TENANT_WIDE,
      'a1',
      'sub1',
      'cs1',
    );
    // s1 + s3 graded → only s2 missing; s3 must NOT be falsely flagged.
    expect(missing).toEqual([
      { student_id: 's2', student_name: 'Bob', admission_number: 'A2' },
    ]);
    expect(prisma.grades.groupBy).toHaveBeenCalledTimes(1);
    // groupBy where is tenant-scoped.
    expect(prisma.grades.groupBy.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      assessment_id: 'a1',
      subject_id: 'sub1',
      class_section_id: 'cs1',
    });
    expect(
      prisma.student_enrollments.findMany.mock.calls[0][0].where,
    ).toMatchObject({ term_id: 'term-tagged' });
  });

  it('falls back to Unknown / empty admission when the student profile is missing', async () => {
    const { service } = await makeService({
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'e1', student_id: 's9', students: null }]),
      },
    });
    const missing = await service.getMissingGrades(
      't1',
      TENANT_WIDE,
      'a1',
      'sub1',
      'cs1',
    );
    expect(missing).toEqual([
      { student_id: 's9', student_name: 'Unknown', admission_number: '' },
    ]);
  });

  it('cursor-paginates the enrolled roster past the page size', async () => {
    const page1 = Array.from({ length: 500 }, (_, i) => ({
      id: `e${i}`,
      student_id: `s${i}`,
      students: { admission_number: `A${i}`, profiles: { full_name: `N${i}` } },
    }));
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce([]);
    const { service } = await makeService({
      grades: {
        // Everyone graded → missing empty; this exercises the pagination loop.
        groupBy: jest
          .fn()
          .mockResolvedValue(page1.map((e) => ({ student_id: e.student_id }))),
      },
      student_enrollments: { findMany },
    });
    const missing = await service.getMissingGrades(
      't1',
      TENANT_WIDE,
      'a1',
      'sub1',
      'cs1',
    );
    expect(missing).toEqual([]);
    // A second page was requested with a cursor after the first full page.
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[1][0].cursor).toEqual({ id: 'e499' });
  });

  it('deduplicates retained enrollment rows for the assessment term', async () => {
    const tagged = {
      student_id: 'student-term-only',
      students: {
        admission_number: 'TERM-ONLY',
        profiles: { full_name: 'Term Tagged' },
      },
    };
    const { service } = await makeService({
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'enrollment-1', ...tagged },
          { id: 'enrollment-2', ...tagged },
        ]),
      },
    });

    const missing = await service.getMissingGrades(
      't1',
      TENANT_WIDE,
      'a1',
      'sub1',
      'cs1',
    );

    expect(missing).toHaveLength(1);
    expect(missing[0]).toEqual({
      student_id: 'student-term-only',
      student_name: 'Term Tagged',
      admission_number: 'TERM-ONLY',
    });
  });
});

describe('ExamsCompletenessService.getGradeCompleteness active roster', () => {
  it('does not let a retained withdrawn grade substitute for an active ungraded student', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        assessment_id: 'a1',
        assessment_name: 'Exam',
        assessment_type: 'exam',
        class_section_id: 'cs1',
        subject_id: 'sub1',
        class_name: 'Class 1',
        subject_name: 'Math',
        total_students: 2,
        // Only active B is counted; withdrawn graded A is retained but excluded.
        graded_students: 1,
      },
    ]);
    const prisma = {
      $queryRaw: queryRaw,
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term1' }) },
    };
    const service = await buildService(prisma);

    const result = await service.getGradeCompleteness(
      't1',
      TENANT_WIDE,
      'term1',
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      total_students: 2,
      graded_students: 1,
      completion_rate: 50,
      is_complete: false,
    });
    const query = queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    const sql = query.strings.join(' ');
    expect(sql).toContain('FROM assessments a');
    expect(sql).toContain('LEFT JOIN student_enrollments se');
    expect(sql).toContain('LEFT JOIN grades g');
    expect(sql).toContain('g.student_id = se.student_id');
    expect(sql).toContain('se.term_id = a.term_id');
    expect(sql).toContain('se.deleted_at IS NULL');
    expect(sql).toContain('se.status IN');
    expect(sql).toContain('COUNT(DISTINCT se.student_id)');
    expect(query.values).toEqual(
      expect.arrayContaining(['active', 'enrolled']),
    );
  });

  it('emits zero-grade assessments and does not cap the term at 200 rows', async () => {
    const rows = Array.from({ length: 201 }, (_, index) => ({
      assessment_id: `assessment-${index}`,
      assessment_name: `Tagged Assessment ${index}`,
      assessment_type: 'exam',
      class_section_id: `section-${index}`,
      subject_id: `subject-${index}`,
      class_name: `Tagged Class ${index}`,
      subject_name: `Tagged Subject ${index}`,
      total_students: 3,
      graded_students: 0,
    }));
    const prisma = {
      // The repaired implementation must never perform the old capped read.
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-tagged' }) },
      assessments: {
        findMany: jest.fn(() => {
          throw new Error('capped assessment read used');
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue(rows),
    };

    const service = await buildService(prisma);
    const result = await service.getGradeCompleteness(
      'tenant-tagged',
      TENANT_WIDE,
      'term-tagged',
    );

    expect(result).toHaveLength(201);
    expect(result[200]).toMatchObject({
      assessment_id: 'assessment-200',
      assessment_name: 'Tagged Assessment 200',
      total_students: 3,
      graded_students: 0,
      completion_rate: 0,
      is_complete: false,
    });
  });
});
