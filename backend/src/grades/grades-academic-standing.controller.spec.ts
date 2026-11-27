import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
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

describe('GradesAcademicStandingController', () => {
  let controller: GradesAcademicStandingController;
  const service = {
    myGpaRecords: jest.fn().mockResolvedValue([]),
    gpaRecords: jest.fn().mockResolvedValue([]),
    currentGpa: jest.fn().mockResolvedValue([]),
    calculateGpa: jest.fn().mockResolvedValue({ cumulative_gpa: 0 }),
    performance: jest.fn().mockResolvedValue({ average: 0 }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAcademicStandingController],
      providers: [
        { provide: GradesAcademicStandingService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesAcademicStandingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('myGpaRecords delegates with only the authenticated caller', async () => {
    await controller.myGpaRecords(req);
    expect(service.myGpaRecords).toHaveBeenCalledWith('user-1');
  });

  it('gpaRecords delegates with caller + studentId', async () => {
    await controller.gpaRecords('stu-1', req);
    expect(service.gpaRecords).toHaveBeenCalledWith('user-1', 'stu-1', false);
  });

  it('currentGpa delegates with caller + studentId', async () => {
    await controller.currentGpa('stu-1', req);
    expect(service.currentGpa).toHaveBeenCalledWith('user-1', 'stu-1', false);
  });

  it('calculateGpa delegates with caller + studentId + dto', async () => {
    const dto = { termId: 't1', gpaType: 'cumulative' as const };
    await controller.calculateGpa('stu-1', dto, req);
    expect(service.calculateGpa).toHaveBeenCalledWith('user-1', 'stu-1', dto);
  });

  it('performance delegates with caller + studentId + termId', async () => {
    await controller.performance('stu-1', { termId: 't1' }, req);
    expect(service.performance).toHaveBeenCalledWith('user-1', 'stu-1', 't1');
  });

  it('performance passes undefined termId when omitted', async () => {
    await controller.performance('stu-1', {}, req);
    expect(service.performance).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      undefined,
    );
  });

  it.each(['gpaRecords', 'currentGpa', 'performance'] as const)(
    'admits DIRECTOR_OF_STUDIES to the %s read without dropping teacher access',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        GradesAcademicStandingController.prototype[method],
      ) as string[];
      expect(roles.length).toBeGreaterThan(0);
      expect(roles).toContain(UserRole.DIRECTOR_OF_STUDIES);
      expect(roles).toContain(UserRole.TEACHER);
    },
  );
});

/**
 * PRODUCT-D3 trace anchor, US-90.4 (BP-BLUEPRINT-0582-001), through the GPA route a
 * standing reader relies on (POST grades/gpa-projections/students/:studentId). The real
 * GpaProjectionService reads the named rule version through the real GpaRuleService and
 * applies exactly its inclusion and credit treatments; with no rule, or an incomplete one,
 * the route is refused naming what is missing and writes nothing.
 */
describe('GradesAcademicStandingController', () => {
  const TENANT = 'tenant-A';
  const STUDENT = '30000000-0000-4000-8000-000000000031';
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
      band('F', '0', '50', '0'),
      band('C', '50', '70', '2'),
      band('B', '70', '80', '3'),
      band('A', '80', '100', '4'),
    ],
  };
  const course = (
    id: string,
    grade: string,
    credits: number,
    extra: Record<string, unknown> = {},
  ) => ({
    id,
    grade,
    credits_earned: credits,
    semester_id: 's1',
    course_id: id,
    status: 'enrolled',
    enrollment_date: null,
    created_at: null,
    courses: { credit_hours: credits },
    ...extra,
  });

  function route(ruleRow: unknown) {
    const projections: Row[] = [];
    const prisma: Record<string, any> = {
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      gpa_projections: makeTable(projections),
      gpa_rule_versions: { findFirst: jest.fn().mockResolvedValue(ruleRow) },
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
        findMany: jest
          .fn()
          .mockResolvedValue([
            course('r1', 'F', 3, {
              course_id: 'MATH',
              enrollment_date: '2025-01-01',
            }),
            course('r2', 'A', 3, {
              course_id: 'MATH',
              enrollment_date: '2025-09-01',
            }),
            course('w1', 'B', 3, { status: 'withdrawn' }),
          ]),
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
    return { controller, projections, prisma, req };
  }

  it('BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy', async () => {
    const named = route({ version_no: 7, treatments: RULE });
    const published = await named.controller.publish(
      STUDENT,
      { intent_id: '9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3c4' },
      named.req,
    );
    // Only the latest MATH attempt counts and the withdrawn course is excluded.
    expect(published).toMatchObject({
      version_no: 1,
      rule_version_no: 7,
      source_count: 1,
      student_id: STUDENT,
      tenant_id: TENANT,
    });
    expect(Number(published.gpa)).toBe(4);
    expect(Number(published.total_credits)).toBe(3);
    // Only published course results are read, tenant- and student-scoped.
    expect(
      named.prisma.student_course_enrollments.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          student_id: STUDENT,
          published_at: { not: null },
        }),
      }),
    );

    // No rule in force: refused with nothing written.
    const missing = route(null);
    await expect(
      missing.controller.publish(
        STUDENT,
        { intent_id: '9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3c5' },
        missing.req,
      ),
    ).rejects.toMatchObject({
      response: { code: 'GPA.RULE.MISSING', retained_projection_id: null },
    });
    expect(missing.projections).toHaveLength(0);

    // A rule that omits its credit basis is refused naming the element.
    const { attempted_vs_earned: _basis, ...withoutBasis } = RULE;
    const incomplete = route({ version_no: 8, treatments: withoutBasis });
    await expect(
      incomplete.controller.publish(
        STUDENT,
        { intent_id: '9b2f6c1e-3d4a-4b5c-8d6e-7f8091a2b3c6' },
        incomplete.req,
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'GPA.RULE.INCOMPLETE',
        missing: ['attempted_vs_earned'],
      },
    });
    expect(incomplete.projections).toHaveLength(0);
  });
});
