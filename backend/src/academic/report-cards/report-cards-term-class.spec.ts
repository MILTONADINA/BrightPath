import { withGradingSystemsFindMany } from '../../grades/grading-systems-findmany.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ReportCardsService } from './report-cards.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { PrismaService } from '../../prisma/prisma.service';

/*
 * TRUTH-038: a single report card prints the class of the enrollment governing
 * the requested term. Writers leave student_enrollments.term_id NULL, so the
 * term-keyed read is backed by a year-scoped fallback. Moved from
 * academic-convergence-records.repro.spec.ts; the first assertion is unchanged.
 */

const TENANT = 'tenant-1';

const student = {
  first_name: 'Jane',
  last_name: 'Doe',
  admission_number: 'ADM-001',
};

type Enrollment = {
  deleted_at: null;
  term_id: string | null;
  created_at: Date;
  academic_years: { terms: { id: string }[] };
  class_sections: { name: string };
};

// Evaluates the where clauses the service sends, so the fallback is exercised
// against the same predicates Prisma would apply, not a fixed fixture.
function buildPrisma(enrollments: Enrollment[]) {
  const termYearMatch = (e: Enrollment, where: Record<string, unknown>) => {
    const rel = where.academic_years as
      { terms: { some: { id: string } } } | undefined;
    return (
      rel === undefined ||
      e.academic_years.terms.some((t) => t.id === rel.terms.some.id)
    );
  };
  return {
    students: {
      findFirst: jest.fn(
        async (args: {
          include: {
            student_enrollments: {
              where: Record<string, unknown>;
              take: number;
            };
          };
        }) => {
          const rel = args.include.student_enrollments;
          const matched = enrollments.filter(
            (e) =>
              e.deleted_at === null &&
              (rel.where.term_id === undefined ||
                e.term_id === rel.where.term_id),
          );
          return {
            ...student,
            student_enrollments: matched.slice(0, rel.take),
          };
        },
      ),
    },
    student_enrollments: {
      findFirst: jest.fn(
        async (args: { where: Record<string, unknown> }) =>
          enrollments.find(
            (e) =>
              e.deleted_at === null &&
              e.term_id === args.where.term_id &&
              termYearMatch(e, args.where),
          ) ?? null,
      ),
    },
    terms: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'term-1',
        name: 'Term 1',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-04-30'),
        academic_years: { name: '2026' },
      }),
    },
    grades: { findMany: jest.fn().mockResolvedValue([]) },
    attendance: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn().mockResolvedValue(null),
    }),
  };
}

async function printedClass(enrollments: Enrollment[]): Promise<string> {
  const prisma = buildPrisma(enrollments);
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ReportCardsService,
      ReportCardsPdfService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const pdf = module.get(ReportCardsPdfService);
  const createPdf = jest
    .spyOn(pdf, 'createPdf')
    .mockResolvedValue(Buffer.from('pdf'));
  await module
    .get(ReportCardsService)
    .generateReportCard('student-1', 'term-1', TENANT);
  return createPdf.mock.calls[0][0].student.class as string;
}

const termYear = [{ id: 'term-1' }];

describe('ReportCardsService single card class (TRUTH-038)', () => {
  it('prints the real class for a student whose enrollment has no term_id', async () => {
    // No enrollment writer sets term_id, so the enrollment row is term_id null.
    // The term-keyed read matches nothing; the year-scoped fallback must find
    // the enrollment whose academic year contains the requested term.
    const enrollments: Enrollment[] = [
      {
        deleted_at: null,
        term_id: null,
        created_at: new Date('2026-01-10'),
        academic_years: { terms: termYear },
        class_sections: { name: 'Form 2A' },
      },
    ];
    expect(await printedClass(enrollments)).toBe('Form 2A');
  });

  it('positive control: a term-keyed enrollment is still printed in preference', async () => {
    const enrollments: Enrollment[] = [
      {
        deleted_at: null,
        term_id: null,
        created_at: new Date('2026-02-01'),
        academic_years: { terms: termYear },
        class_sections: { name: 'Form 2A' },
      },
      {
        deleted_at: null,
        term_id: 'term-1',
        created_at: new Date('2026-01-10'),
        academic_years: { terms: termYear },
        class_sections: { name: 'Form 1B' },
      },
    ];
    expect(await printedClass(enrollments)).toBe('Form 1B');
  });

  it('positive control: an enrollment in another academic year does not print', async () => {
    const enrollments: Enrollment[] = [
      {
        deleted_at: null,
        term_id: null,
        created_at: new Date('2025-01-10'),
        academic_years: { terms: [{ id: 'term-other' }] },
        class_sections: { name: 'Form 9Z' },
      },
    ];
    expect(await printedClass(enrollments)).toBe('N/A');
  });
});
