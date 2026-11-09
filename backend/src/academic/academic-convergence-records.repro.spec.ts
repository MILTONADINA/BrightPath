import { Test } from '@nestjs/testing';
import { buildCardData } from './report-cards/report-cards.helpers';
import { ResearchProjectsService } from './research-projects.service';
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
