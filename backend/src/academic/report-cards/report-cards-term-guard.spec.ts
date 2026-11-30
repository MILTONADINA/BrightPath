import { withGradingSystemsFindMany } from '../../grades/grading-systems-findmany.spec-helper';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportCardsService } from './report-cards.service';

/**
 * A report card is an official academic document a school hands to a parent.
 * The term lookup is tenant-scoped and may return null, but nothing checked it:
 * buildCardData substitutes `term?.name || 'Term 1'` and the current calendar
 * year, and attendanceWhere drops its date bounds when there is no term. So a
 * missing, deleted, or cross-tenant termId produced a PDF labelled "Term 1"
 * with no grades and attendance counted across ALL dates — indistinguishable
 * from a real one.
 */
describe('ReportCardsService — invalid term must 404, never render', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const TERM = 'term-does-not-exist';

  const makeDeps = (term: unknown) => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: STUDENT,
          student_enrollments: [],
        }),
      },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest
          .fn()
          .mockResolvedValue([{ student_id: STUDENT, students: {} }]),
      },
      terms: { findFirst: jest.fn().mockResolvedValue(term) },
      grades: { findMany: jest.fn().mockResolvedValue([]) },
      attendance_entries: { findMany: jest.fn().mockResolvedValue([]) },
      grading_systems: withGradingSystemsFindMany({
        findFirst: jest.fn().mockResolvedValue(null),
      }),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    } as unknown as PrismaService;
    const pdf = {
      createPdf: jest.fn().mockResolvedValue(Buffer.from('PDF')),
      calculateLetterGrade: jest.fn(),
    };
    return { prisma, pdf };
  };

  const validTerm = {
    id: 'term-1',
    name: 'Term 2',
    start_date: new Date('2026-05-01'),
    end_date: new Date('2026-08-01'),
    academic_years: { name: '2026' },
  };

  it('REGRESSION: a single report card 404s instead of rendering a fabricated period', async () => {
    const { prisma, pdf } = makeDeps(null);
    const service = new ReportCardsService(prisma, pdf as never);

    await expect(
      service.generateReportCard(STUDENT, TERM, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);

    // The decisive assertion: no document is produced at all.
    expect(pdf.createPdf).not.toHaveBeenCalled();
  });

  it('scopes the term lookup to the caller tenant', async () => {
    const { prisma, pdf } = makeDeps(validTerm);
    const service = new ReportCardsService(prisma, pdf as never);

    await service.generateReportCard(STUDENT, 'term-1', TENANT);

    expect(prisma.terms.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'term-1', tenant_id: TENANT },
      }),
    );
  });

  it('PRESERVATION: a valid term still renders a report card', async () => {
    const { prisma, pdf } = makeDeps(validTerm);
    const service = new ReportCardsService(prisma, pdf as never);

    await expect(
      service.generateReportCard(STUDENT, 'term-1', TENANT),
    ).resolves.toBeDefined();
    expect(pdf.createPdf).toHaveBeenCalled();
  });

  it('PRESERVATION: a valid term with NO grades still renders (genuinely empty is not an error)', async () => {
    const { prisma, pdf } = makeDeps(validTerm);
    (prisma.grades.findMany as jest.Mock).mockResolvedValue([]);
    const service = new ReportCardsService(prisma, pdf as never);

    await expect(
      service.generateReportCard(STUDENT, 'term-1', TENANT),
    ).resolves.toBeDefined();
    expect(pdf.createPdf).toHaveBeenCalled();
  });
});
