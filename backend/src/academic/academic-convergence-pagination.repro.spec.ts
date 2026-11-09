import { Test, TestingModule } from '@nestjs/testing';
import { ResearchProjectsService } from './research-projects.service';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { CoursesService } from './courses.service';
import { AcademicYearsService } from './academic-years.service';
import { TermsService } from './terms.service';
import { ProgramsService } from './programs.service';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { AcademicTimetableInitService } from './academic-timetable-init.service';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Convergence repro for module academic: silent truncation of capped lists.
 *
 * Contract (INV-TRUTH-004): a server-side cap MUST NOT be read as completeness.
 * Completeness MUST be explicit (meta.hasMore, meta.total or a cursor).
 *
 * Each test seeds MORE rows than the production cap, drives the real service
 * through a findMany fake that honours the real `take`, and asserts the caller
 * can tell the response is partial. On the current code the response is a bare
 * array of exactly `cap` rows with no signal, so each test fails.
 */

const TENANT = 'tenant-1';

// Honour the real `take` the production query passes, like the database would.
const takeRows = <T>(rows: T[]) =>
  jest.fn(async (args?: { take?: number }) =>
    rows.slice(0, args?.take ?? rows.length),
  );

const seq = (n: number, make: (i: number) => Record<string, unknown>) =>
  Array.from({ length: n }, (_, i) => make(i));

// Explicit completeness: a bare array must hold every row; a wrapper must say
// hasMore or total. A cap-sized bare array of a larger set is silently partial.
function expectNotSilentlyPartial(result: unknown, total: number) {
  if (Array.isArray(result)) {
    expect(result).toHaveLength(total);
    return;
  }
  const meta = (result as { meta?: { hasMore?: boolean; total?: number } })
    .meta;
  expect(meta?.hasMore === true || meta?.total === total).toBe(true);
}

describe('academic list caps are never read as complete (INV-TRUTH-004)', () => {
  let prisma: Record<string, Record<string, jest.Mock>>;
  let module: TestingModule;

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'student-1', organization_id: 'org-1' }),
      },
      organizations: {
        findMany: jest.fn().mockResolvedValue([{ id: 'org-1' }]),
      },
    };
  });

  afterEach(() => jest.clearAllMocks());

  async function build<T>(
    cls: new (...a: never[]) => T,
    extra: unknown[] = [],
  ) {
    module = await Test.createTestingModule({
      providers: [
        cls,
        { provide: PrismaService, useValue: prisma },
        ...(extra as never[]),
      ],
    }).compile();
    return module.get(cls);
  }

  it('research-projects findAll: 201 rows, cap 200, no completeness signal', async () => {
    prisma.research_projects = {
      findMany: takeRows(
        seq(201, (i) => ({
          id: `rp-${i}`,
          created_at: new Date(2026, 0, 1, 0, 0, i),
          student_program_enrollments: null,
        })),
      ),
      count: jest.fn().mockResolvedValue(201),
    } as never;
    const svc = await build(ResearchProjectsService);
    const result = await svc.findAll('u1');
    expectNotSilentlyPartial(result, 201);
  });

  it('program-enrollments findAll: 501 rows, cap 500, no completeness signal', async () => {
    prisma.student_program_enrollments = {
      findMany: takeRows(
        seq(501, (i) => ({
          id: `spe-${i}`,
          registration_number: `R${String(i).padStart(4, '0')}`,
          students: {
            organization_id: 'org-1',
            profiles: { full_name: `Student ${i}` },
          },
          programs: { organization_id: 'org-1', program_name: 'Biology' },
        })),
      ),
      count: jest.fn().mockResolvedValue(501),
    } as never;
    const svc = await build(ProgramEnrollmentsService);
    const result = await svc.findAll('u1');
    expectNotSilentlyPartial(result, 501);
  });

  it('courses findAll without page/limit: 150 courses, bare array stops at 100', async () => {
    prisma.courses = {
      findMany: jest.fn(async (args: { skip: number; take: number }) =>
        seq(150, (i) => ({
          id: `c-${i}`,
          course_code: `C${i}`,
          program_courses: [],
        })).slice(args.skip, args.skip + args.take),
      ),
      count: jest.fn().mockResolvedValue(150),
    } as never;
    const svc = await build(CoursesService);
    const result = await svc.findAll('u1', {});
    expectNotSilentlyPartial(result, 150);
  });

  it('academic-years findAll: 101 rows, cap 100, no completeness signal', async () => {
    prisma.academic_years = {
      findMany: takeRows(
        seq(101, (i) => ({
          id: `ay-${i}`,
          start_date: new Date(2000 + i, 0, 1),
        })),
      ),
    } as never;
    const svc = await build(AcademicYearsService);
    const result = await svc.findAll('u1');
    expectNotSilentlyPartial(result, 101);
  });

  it('terms findAll: 101 rows, cap 100, newest terms silently dropped', async () => {
    prisma.terms = {
      findMany: takeRows(
        seq(101, (i) => ({
          id: `t-${i}`,
          start_date: new Date(2000 + i, 0, 1),
        })),
      ),
      count: jest.fn().mockResolvedValue(101),
    } as never;
    const svc = await build(TermsService);
    const result = await svc.findAll('u1');
    expectNotSilentlyPartial(result, 101);
  });

  it('programs findAll: 101 rows, cap 100, no completeness signal', async () => {
    prisma.programs = {
      findMany: takeRows(
        seq(101, (i) => ({
          id: `p-${i}`,
          program_name: `P${String(i).padStart(3, '0')}`,
        })),
      ),
    } as never;
    const svc = await build(ProgramsService);
    const result = await svc.findAll('u1');
    expectNotSilentlyPartial(result, 101);
  });

  it('subject option groups list: 501 rows, cap 500, no completeness signal', async () => {
    prisma.subject_option_groups = {
      findMany: takeRows(seq(501, (i) => ({ id: `og-${i}`, name: `G${i}` }))),
    } as never;
    const svc = await build(SubjectOptionGroupsService);
    const result = await svc.list('u1');
    expectNotSilentlyPartial(result, 501);
  });

  it('student course enrollments list: 501 rows, cap 500, no completeness signal', async () => {
    prisma.student_course_enrollments = {
      findMany: takeRows(
        seq(501, (i) => ({ id: `sce-${i}`, status: 'enrolled', courses: {} })),
      ),
    } as never;
    const controller = await (async () => {
      module = await Test.createTestingModule({
        controllers: [SubjectsEnrollmentsController],
        providers: [
          { provide: PrismaService, useValue: prisma },
          { provide: SubjectsEnrollmentsService, useValue: {} },
        ],
      }).compile();
      return module.get(SubjectsEnrollmentsController);
    })();
    const req = { user: { sub: 'u1', tenant_id: TENANT } } as never;
    const result = await controller.getStudentEnrollments(
      req,
      '11111111-1111-4111-8111-111111111111',
    );
    expectNotSilentlyPartial(result, 501);
  });

  it('timetable init: 1001 active sections, cap 1000, partial input with no truncation flag', async () => {
    prisma.class_sections = {
      findMany: takeRows(
        seq(1001, (i) => ({ id: `cs-${i}`, name: `S${i}`, program_id: null })),
      ),
      groupBy: jest.fn().mockResolvedValue([]),
    } as never;
    prisma.student_enrollments = {
      groupBy: jest.fn().mockResolvedValue([]),
    } as never;
    prisma.program_courses = {
      findMany: jest.fn().mockResolvedValue([]),
    } as never;
    prisma.staff = { findMany: jest.fn().mockResolvedValue([]) } as never;
    const svc = await build(AcademicTimetableInitService);
    const result = await svc.initData('u1', {} as never);
    const flagged = (result as { truncated?: boolean }).truncated === true;
    expect(result.classSections.length === 1001 || flagged).toBe(true);
  });

  it('LMS class materials: 501 rows, cap 500, class list reads as complete', async () => {
    prisma.course_materials = {
      findMany: takeRows(
        seq(501, (i) => ({
          id: `m-${i}`,
          display_order: i,
          created_at: new Date(0),
        })),
      ),
    } as never;
    module = await Test.createTestingModule({
      providers: [
        LmsMaterialsQueryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const svc = module.get(LmsMaterialsQueryService);
    const result = await svc.listRawForClass({
      tenantId: TENANT,
      userId: 'u1',
      userRoles: ['admin'] as never,
      classId: '22222222-2222-4222-8222-222222222222',
      staffCapabilityRoles: ['admin'],
    });
    expectNotSilentlyPartial(result, 501);
  });
});
