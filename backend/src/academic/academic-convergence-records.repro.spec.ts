import { Test, TestingModule } from '@nestjs/testing';
import { ReportCardsService } from './report-cards/report-cards.service';
import { ReportCardsPdfService } from './report-cards/report-cards-pdf.service';
import { buildCardData } from './report-cards/report-cards.helpers';
import { ResearchProjectsService } from './research-projects.service';
import { AcademicYearsService } from './academic-years.service';
import { createTermSafely } from './academic-term-write.helper';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Convergence repro for module academic: official-record and date integrity.
 *
 * Every test drives the real function through a fixture that the production
 * query shape would produce, and asserts the record-integrity contract. Each
 * test is expected to FAIL on the current code; the failing line is the
 * defect evidence.
 */

const TENANT = 'tenant-1';

const student = {
  first_name: 'Jane',
  last_name: 'Doe',
  admission_number: 'ADM-001',
};

const gradeRow = (
  percentage: string | null,
  weight = '1',
  subject = 'Mathematics',
) => ({
  student_id: 'student-1',
  subject_id: 'math',
  marks_obtained: percentage,
  percentage,
  letter_grade: null,
  remarks: null,
  subjects: { name: subject },
  assessments: { weight },
});

describe('report card grade integrity (official record)', () => {
  it('printed score and letter grade agree at a band boundary (INV-TRUTH-018)', () => {
    // Exact 79.996 prints as 80.00 but was graded from 79.996, so the letter
    // on the card does not match the score printed beside it.
    const letterGrade = (p: number) => (p >= 80 ? 'A' : 'B');
    const data = buildCardData(
      student,
      null,
      [gradeRow('79.996')],
      [],
      letterGrade,
    );
    expect(data.grades[0].score).toBe(80);
    expect(data.grades[0].grade).toBe(letterGrade(data.grades[0].score));
  });

  it('an unknown (null) percentage is not counted as 0 with full weight (INV-TRUTH-015)', () => {
    // (null -> 0) + 80, equal weights, is averaged to 40 and printed as the
    // subject score. The unknown result must not manufacture a numeric 0.
    const data = buildCardData(
      student,
      null,
      [gradeRow(null), gradeRow('80')],
      [],
      () => 'D',
    );
    expect(data.grades[0].score).not.toBe(40);
  });
});

describe('ReportCardsService single card class (INV-TRUTH-018)', () => {
  it('prints the real class for a student whose enrollment has no term_id', async () => {
    // No enrollment writer sets term_id, so the enrollment row is term_id null.
    // The real where clause (term_id = termId) matches nothing, and the card
    // falls back to class "N/A" for every student.
    const enrollments = [
      {
        deleted_at: null,
        term_id: null,
        created_at: new Date('2026-01-10'),
        class_sections: { name: 'Form 2A' },
      },
    ];
    const prisma = {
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
      grading_systems: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportCardsService,
        ReportCardsPdfService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const service = module.get(ReportCardsService);
    const pdf = module.get(ReportCardsPdfService);
    const createPdf = jest
      .spyOn(pdf, 'createPdf')
      .mockResolvedValue(Buffer.from('pdf'));

    await service.generateReportCard('student-1', 'term-1', TENANT);

    expect(createPdf.mock.calls[0][0].student.class).toBe('Form 2A');
  });
});

describe('date-only columns receive a calendar date (INV-TIME-002)', () => {
  it('research proposal_date keeps the calendar day the client wrote', async () => {
    // "2026-03-01T00:30:00+02:00" is 2026-02-28T22:30Z. The Date passed for the
    // @db.Date column carries the previous UTC day.
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'enr-1',
          students: { organization_id: 'org-1' },
          programs: { organization_id: 'org-1' },
        }),
      },
      research_projects: {
        create: jest.fn().mockResolvedValue({ id: 'rp-1' }),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await module.get(ResearchProjectsService).create('u1', {
      title: 'Thesis',
      research_type: 'thesis',
      student_program_enrollment_id: 'enr-1',
      supervisor_id: 'sup-1',
      proposal_date: '2026-03-01T00:30:00+02:00',
    } as never);
    const stored = prisma.research_projects.create.mock.calls[0][0].data
      .proposal_date as Date;
    expect(stored.toISOString().slice(0, 10)).toBe('2026-03-01');
  });

  it('academic year start_date written to @db.Date is a calendar date', async () => {
    const prisma: Record<string, unknown> = {
      academic_years: { create: jest.fn().mockResolvedValue({ id: 'ay-1' }) },
    };
    const service = new AcademicYearsService(prisma as never);
    await service.create({
      tenant_id: TENANT,
      name: '2026',
      start_date: '2026-09-01T00:00:00+02:00',
      end_date: '2026-12-01',
    } as never);
    const data = (prisma.academic_years as { create: jest.Mock }).create.mock
      .calls[0][0].data as { start_date: unknown };
    expect(String(data.start_date)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('term start_date written to @db.Date is a calendar date', async () => {
    const tx: Record<string, unknown> = {
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ay-1',
          tenant_id: TENANT,
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
        }),
      },
      terms: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 't-1' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'ay-1' }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    tx.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(tx));
    await createTermSafely(
      tx as never,
      {
        tenant_id: TENANT,
        academic_year_id: 'ay-1',
        name: 'Term 1',
        start_date: '2026-10-01T00:00:00+02:00',
        end_date: '2026-12-01',
      } as never,
    );
    const data = (tx.terms as { create: jest.Mock }).create.mock.calls[0][0]
      .data as { start_date: unknown };
    expect(String(data.start_date)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('research register delete leaves an audit record (official record)', () => {
  it('removing a research project writes an audit record', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      research_projects: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const module = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await module.get(ResearchProjectsService).remove('rp-1', 'u1');
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });
});

describe('enrollment transfer closes the source class (official record)', () => {
  it('a transfer create closes the open enrollment in the source class', async () => {
    const mockPrisma: Record<string, unknown> = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'registrar', organization_id: 'org-1' }]),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's-1', organization_id: 'org-1' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c-2',
          capacity: null,
          organization_id: 'org-1',
        }),
      },
      enrollment_history: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'eh-new' }),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    mockPrisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(mockPrisma),
    );
    const module = await Test.createTestingModule({
      providers: [
        AcademicEnrollmentCreateService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    await module.get(AcademicEnrollmentCreateService).create('u1', {
      student_id: 's-1',
      class_id: 'c-2',
      is_transfer: true,
      transfer_from_class_id: 'c-1',
    } as never);
    const updateMany = (
      mockPrisma.enrollment_history as { updateMany: jest.Mock }
    ).updateMany;
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          class_id: 'c-1',
          exited_at: null,
        }),
      }),
    );
  });
});

describe('research project read is tenant-proofed on embedded relations (INV-TENANCY-004)', () => {
  it('does not return another tenant enrollment embedded through the FK', async () => {
    const foreignEnrollment = {
      id: 'enr-x',
      tenant_id: 'tenant-2',
      registration_number: 'R9',
      students: { profiles: { full_name: 'Outsider Name' } },
      programs: { program_name: 'Foreign' },
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      // The FK points at a tenant-2 enrollment (FK drift or service_role write).
      // Honour an embedded relation's own tenant predicate, as Prisma does.
      research_projects: {
        findMany: jest.fn(
          async (args: {
            include: Record<string, { where?: { tenant_id?: string } }>;
          }) => {
            const rel = args.include.student_program_enrollments;
            const hidden =
              rel?.where?.tenant_id !== undefined &&
              rel.where.tenant_id !== foreignEnrollment.tenant_id;
            return [
              {
                id: 'rp-1',
                tenant_id: TENANT,
                student_program_enrollment_id: 'enr-x',
                student_program_enrollments: hidden ? null : foreignEnrollment,
                staff_research_projects_supervisor_idTostaff: null,
                staff_research_projects_co_supervisor_idTostaff: null,
              },
            ];
          },
        ),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const rows = await module.get(ResearchProjectsService).findAll('u1');
    expect(JSON.stringify(rows)).not.toContain('Outsider Name');
  });
});
