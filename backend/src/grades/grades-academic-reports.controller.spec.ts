import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicReportsController } from './grades-academic-reports.controller';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GpaProjectionController } from './gpa-projection.controller';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaRuleService } from './gpa-rule.service';
import { makeTable } from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

// The GPA projection route's staff school predicate (ADR-006) is not under test here.
jest.mock('./grades-read-authorization.helper', () => ({
  ...jest.requireActual('./grades-read-authorization.helper'),
  gradeStaffSchoolWhere: jest.fn().mockResolvedValue({ students: {} }),
}));

describe('GradesAcademicReportsController', () => {
  let controller: GradesAcademicReportsController;
  const service = {
    assessmentCoverage: jest.fn().mockResolvedValue([]),
    programRequirements: jest.fn().mockResolvedValue([]),
    recentGradesWithAssessments: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAcademicReportsController],
      providers: [{ provide: GradesAcademicReportsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesAcademicReportsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('assessmentCoverage delegates with caller + classId', async () => {
    await controller.assessmentCoverage({ classId: 'c1' }, req);
    expect(service.assessmentCoverage).toHaveBeenCalledWith('user-1', 'c1');
  });

  it('assessmentCoverage passes undefined classId when omitted', async () => {
    await controller.assessmentCoverage({}, req);
    expect(service.assessmentCoverage).toHaveBeenCalledWith(
      'user-1',
      undefined,
    );
  });

  it('programRequirements delegates with caller + programId', async () => {
    await controller.programRequirements({ programId: 'p1' }, req);
    expect(service.programRequirements).toHaveBeenCalledWith('user-1', 'p1');
  });

  it('withAssessments delegates with caller + studentId + limit', async () => {
    await controller.withAssessments('stu-1', { limit: 3 }, req);
    expect(service.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      3,
    );
  });

  it('withAssessments defaults limit to 5', async () => {
    await controller.withAssessments('stu-1', {}, req);
    expect(service.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      5,
    );
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.5 (BP-BLUEPRINT-0583-001), through the official GPA
 * report route (POST grades/gpa-projections/students/:studentId). Republishing the same
 * frozen results returns the same content-addressed version; a source correction is
 * published as version 2 that supersedes version 1 (kept unchanged); a concurrent
 * publication that wins the version is an explicit 409, never a mixed row.
 */
describe('GradesAcademicReportsController', () => {
  const TENANT = 'tenant-A';
  const STUDENT = '30000000-0000-4000-8000-000000000041';
  const RULE = {
    publication_states: 'published',
    periods: 'all_terms',
    attempted_vs_earned: 'earned_credits',
    transfer: 'include',
    failed: 'include_zero',
    withdrawn: 'exclude',
    incomplete: 'exclude',
    repeats: 'latest_attempt',
    amnesty: 'none',
    programme_change: 'carry_forward',
    rounding: 'half_up_2dp',
  };
  const band = (
    label: string,
    lower: string,
    upper: string,
    points: string,
  ) => ({
    label,
    lower,
    upper,
    lower_inclusive: true,
    upper_inclusive: label === 'A',
    points,
  });
  const SCALE_SPEC = {
    input_unit: 'percent',
    resolution_places: 0,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [
      band('C', '0', '70', '2'),
      band('B', '70', '80', '3'),
      band('A', '80', '100', '4'),
    ],
  };
  const course = (id: string, grade: string) => ({
    id,
    grade,
    credits_earned: 3,
    semester_id: 's1',
    course_id: id,
    status: 'enrolled',
    enrollment_date: null,
    created_at: null,
    courses: { credit_hours: 3 },
  });
  const intent = (n: number) =>
    `9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3${String(n).padStart(2, '0')}`;

  function route() {
    const projections: Row[] = [];
    let source = [course('a', 'A'), course('b', 'B')];
    const prisma: Record<string, any> = {
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      gpa_projections: makeTable(projections, [
        (r, d) =>
          r.tenant_id === d.tenant_id &&
          r.student_id === d.student_id &&
          r.version_no === d.version_no,
      ]),
      gpa_rule_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ version_no: 1, treatments: RULE }),
      },
      grading_scale_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'scale-1',
            version_no: 1,
            spec: SCALE_SPEC,
          }),
      },
      student_course_enrollments: {
        findMany: jest.fn(async () => source),
      },
    };
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const controller = new GpaProjectionController(
      new GpaProjectionService(
        prisma as never,
        audit as never,
        new GpaRuleService(prisma as never, audit as never),
      ),
    );
    const req = {
      user: { sub: 'registrar-1', tenant_id: TENANT },
      authorizedRoles: ['registrar'],
    } as never;
    return {
      controller,
      projections,
      prisma,
      audit,
      req,
      correct: (next: ReturnType<typeof course>[]) => {
        source = next;
      },
    };
  }

  it('BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction', async () => {
    const env = route();
    const v1 = await env.controller.publish(
      STUDENT,
      { intent_id: intent(1) },
      env.req,
    );
    expect(v1).toMatchObject({ version_no: 1, supersedes: null });
    expect(v1.content_address).toMatch(/^sha256:[0-9a-f]{64}$/);
    const v1Snapshot = JSON.stringify(v1);

    // The same frozen results, read in another order, reproduce version 1 with no write.
    env.correct([course('b', 'B'), course('a', 'A')]);
    const replay = await env.controller.publish(
      STUDENT,
      { intent_id: intent(2) },
      env.req,
    );
    expect(replay.id).toBe(v1.id);
    expect(env.projections).toHaveLength(1);

    // A source correction supersedes version 1 with a link; version 1 is retained.
    env.correct([course('a', 'A'), course('b', 'C')]);
    const v2 = await env.controller.publish(
      STUDENT,
      { intent_id: intent(3) },
      env.req,
    );
    expect(v2).toMatchObject({ version_no: 2, supersedes: v1.id });
    expect(v2.content_address).not.toBe(v1.content_address);
    expect(Number(v2.gpa)).toBe(3);
    expect(JSON.stringify(env.projections[0])).toBe(v1Snapshot);
    expect(env.audit.logAwait).toHaveBeenCalledTimes(2);
    for (const call of env.audit.logAwait.mock.calls) {
      expect(call[1]).toEqual({ tx: env.prisma });
    }

    // A concurrent writer that wins version 3 makes this publication an explicit 409.
    env.correct([course('a', 'B'), course('b', 'C')]);
    env.prisma.gpa_projections.create.mockImplementationOnce(() =>
      Promise.reject(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      ),
    );
    await expect(
      env.controller.publish(STUDENT, { intent_id: intent(4) }, env.req),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(env.projections).toHaveLength(2);
  });
});
