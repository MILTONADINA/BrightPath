import { Test, TestingModule } from '@nestjs/testing';
import { StaffHodService } from './staff-hod.service';
import { PrismaService } from '../prisma/prisma.service';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  HOD,
  O1,
  HQ,
  S1,
  S3,
  T,
  U1,
  actor,
  createWorld,
  intent,
  refused,
  type World,
} from '../../test/support/work-and-leave-memory-db';

describe('StaffHodService', () => {
  let service: StaffHodService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrisma = {
    profiles: { findUnique: jest.fn(), findMany: jest.fn() },
    hod_assignments: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    staff: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffHodService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<StaffHodService>(StaffHodService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveTenantId', () => {
    it('returns the JWT tenant id when present', async () => {
      expect(await service.resolveTenantId('t-1', 'u-1')).toBe('t-1');
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns empty string when no tenant and no user', async () => {
      expect(await service.resolveTenantId(undefined, undefined)).toBe('');
    });

    it('looks up profile tenant when only userId given', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-2' });
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('t-2');
    });

    it('returns empty string when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('');
    });
  });

  describe('listAssignments', () => {
    it('returns [] when tenant is empty', async () => {
      expect(await service.listAssignments('', {})).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(mockPrisma.hod_assignments.findMany).not.toHaveBeenCalled();
    });

    it('maps rows with department, profile name and active flag', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        {
          id: 'a1',
          tenant_id: 't-1',
          department_id: 'd1',
          user_id: 'u1',
          start_date: new Date('2026-01-01'),
          end_date: null,
          created_at: new Date('2026-01-02'),
          departments: { name: 'Sciences' },
        },
      ]);
      mockPrisma.hod_assignments.count.mockResolvedValue(1);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', full_name: 'Jane Doe' },
      ]);

      const result = await service.listAssignments(
        't-1',
        { departmentId: 'd1' },
        tenantWideScope,
      );
      expect(mockPrisma.hod_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', department_id: 'd1' },
        }),
      );
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['u1'] }, tenant_id: 't-1' },
        }),
      );
      expect(result.data[0]).toMatchObject({
        id: 'a1',
        department_name: 'Sciences',
        staff_id: 'u1',
        staff_name: 'Jane Doe',
        academic_year_id: '',
        is_active: true,
      });
    });

    it('handles end_date present, missing profile and missing created_at', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        {
          id: 'a2',
          tenant_id: 't-1',
          department_id: 'd2',
          user_id: 'u2',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-06-01'),
          created_at: null,
          departments: null,
        },
      ]);
      mockPrisma.hod_assignments.count.mockResolvedValue(1);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'u2', full_name: null },
      ]);

      const result = await service.listAssignments('t-1', {}, tenantWideScope);
      expect(mockPrisma.hod_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't-1' } }),
      );
      expect(result.data[0]).toMatchObject({
        department_name: undefined,
        staff_name: undefined,
        is_active: false,
        end_date: new Date('2026-06-01').toISOString(),
        created_at: new Date('2026-01-01').toISOString(),
      });
    });

    it('skips profile lookup when there are no rows', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([]);
      const result = await service.listAssignments('t-1', {}, tenantWideScope);
      expect(result.data).toEqual([]);
      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('orphanedCount', () => {
    it('returns 0 when tenant is empty', async () => {
      expect(await service.orphanedCount('')).toEqual({ count: 0 });
    });

    it('returns 0 when there are no assignments', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([]);
      expect(await service.orphanedCount('t-1', tenantWideScope)).toEqual({
        count: 0,
      });
      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('counts assignments whose profile no longer exists', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        { user_id: 'u1' },
        { user_id: 'u2' },
        { user_id: 'u1' },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([{ id: 'u1' }]);
      expect(await service.orphanedCount('t-1', tenantWideScope)).toEqual({
        count: 1,
      });
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['u1', 'u2'] }, tenant_id: 't-1' },
        }),
      );
    });
  });

  describe('eligibleHod', () => {
    it('returns [] when tenant is empty', async () => {
      expect(await service.eligibleHod('')).toEqual([]);
    });

    it('maps staff with profile and roles, scoped by schoolId', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's1',
          user_id: 'u1',
          profiles: { id: 'u1', full_name: 'Jane', email: 'j@x.io' },
        },
        { id: 's2', user_id: 'u2', profiles: null },
      ]);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'u1', role: 'teacher' },
        { user_id: 'u1', role: 'hod' },
      ]);

      const result = await service.eligibleHod('t-1', 'sch-1', tenantWideScope);
      expect(mockPrisma.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organization_id: 'sch-1' }),
        }),
      );
      expect(result[0]).toEqual({
        id: 's1',
        profile: { id: 'u1', full_name: 'Jane', email: 'j@x.io' },
        user_roles: [{ role: 'teacher' }, { role: 'hod' }],
      });
      expect(result[1]).toEqual({ id: 's2', profile: null, user_roles: [] });
    });

    it('walks past the first 100 candidates instead of presenting a truncated set', async () => {
      const row = (index: number) => ({
        id: `s${String(index).padStart(3, '0')}`,
        user_id: `u${String(index).padStart(3, '0')}`,
        profiles: null,
      });
      const firstPage = Array.from({ length: 100 }, (_, index) => row(index));
      const secondPage = [row(100)];
      mockPrisma.staff.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage);
      mockPrisma.user_roles.findMany.mockResolvedValue([]);

      const result = await service.eligibleHod('t-1', 'sch-1', tenantWideScope);

      expect(result).toHaveLength(101);
      expect(mockPrisma.staff.findMany).toHaveBeenCalledTimes(2);
      expect(mockPrisma.staff.findMany.mock.calls[0][0]).toEqual(
        expect.objectContaining({ orderBy: { id: 'asc' }, take: 100 }),
      );
      expect(mockPrisma.staff.findMany.mock.calls[1][0]).toEqual(
        expect.objectContaining({
          orderBy: { id: 'asc' },
          take: 100,
          cursor: { id: 's099' },
          skip: 1,
        }),
      );
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 't-1' }),
        }),
      );
    });

    it('handles staff with null profile fields and no roles', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's3',
          user_id: 'u3',
          profiles: { id: 'u3', full_name: null, email: null },
        },
      ]);
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      const result = await service.eligibleHod(
        't-1',
        undefined,
        tenantWideScope,
      );
      expect(result[0].profile).toEqual({ id: 'u3', full_name: '', email: '' });
      expect(result[0].user_roles).toEqual([]);
    });

    it('skips role lookup when there is no staff', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([]);
      const result = await service.eligibleHod(
        't-1',
        undefined,
        tenantWideScope,
      );
      expect(result).toEqual([]);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('departmentPresets', () => {
    it('returns presets for a known level', () => {
      expect(service.departmentPresets('secondary').length).toBeGreaterThan(0);
    });

    it('returns [] for an unknown level', () => {
      expect(service.departmentPresets('nope')).toEqual([]);
    });

    it('returns [] when level is undefined', () => {
      expect(service.departmentPresets()).toEqual([]);
    });
  });

  describe('institutionLevel', () => {
    it('returns null when tenant is empty', async () => {
      expect(await service.institutionLevel('')).toEqual({ level: null });
    });

    it('returns the organization type', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({
        type: 'university',
      });
      expect(await service.institutionLevel('t-1', tenantWideScope)).toEqual({
        level: 'university',
      });
    });

    it('returns null when no organization is found', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue(null);
      expect(await service.institutionLevel('t-1', tenantWideScope)).toEqual({
        level: null,
      });
    });
  });

  it('pairs HOD support reads and role projections to a school scope', async () => {
    const scope = { tenantWide: false, organizationIds: ['school-a'] };
    mockPrisma.hod_assignments.findMany.mockResolvedValue([]);

    await service.listAssignments('t-1', {}, scope);
    await service.orphanedCount('t-1', scope);
    mockPrisma.staff.findMany.mockResolvedValue([]);
    await service.eligibleHod('t-1', undefined, scope);
    await service.institutionLevel('t-1', scope);

    for (const [args] of mockPrisma.hod_assignments.findMany.mock.calls) {
      expect(args.where.departments).toEqual({
        OR: [
          { organization_id: { in: ['school-a'] } },
          { organization_id: null },
        ],
      });
    }
    expect(mockPrisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ organization_id: { in: ['school-a'] } }],
        }),
      }),
    );
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        // `organizations` has no organization_id column; the school is the row.
        where: { tenant_id: 't-1', id: { in: ['school-a'] } },
      }),
    );
  });

  it('does not narrow the institution lookup for a tenant-wide caller', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);
    await service.institutionLevel('t-1', tenantWideScope);
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't-1' } }),
    );
  });

  it('matches no school for an empty school scope', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);
    await service.institutionLevel('t-1', {
      tenantWide: false,
      organizationIds: [],
    });
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't-1', id: { in: [] } },
      }),
    );
  });
});

describe('graph-work-and-leave D4 behaviour', () => {
  /** The staff lookup fails closed without a scope; these actors are scoped to school O1. */
  const schoolO1 = { tenantWide: false, organizationIds: [O1] };
  /** Staff are active, as the eligible-HOD read requires. */
  const school = (w: World) => {
    for (const row of w.rows('staff')) row.employment_status = 'active';
    return new StaffHodService(w.prisma as never);
  };
  const publishCriteria = (w: World) =>
    w.wl.criteria(
      {
        organization_id: O1,
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: ['ABSENCE_RECORD', 'OBSERVATION_NOTES'],
        intent_id: intent(),
      },
      actor(ADMIN),
    );
  const assessment = (staff_id: string, extra: object = {}) => ({
    staff_id,
    criteria_version: 1,
    purpose: 'PERFORMANCE_REVIEW',
    ratings: { C1: 1 },
    reasons: 'Observed three lessons',
    sources: [],
    expected_version: 0,
    intent_id: intent(),
    ...extra,
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment', async () => {
    const w = createWorld();
    const hod = school(w);
    await publishCriteria(w);
    const before = JSON.stringify(w.rows('staff'));
    // Given an assessment with a low rating, an absence record and a health-related input
    // When the assessment is recorded
    const recorded = await w.wl.assess(
      assessment(S1, {
        sources: [{ kind: 'ABSENCE_RECORD', id: 'abs-1', version: 1 }],
      }) as never,
      actor(HOD),
    );
    await refused(
      () =>
        w.wl.assess(
          assessment(S1, {
            sources: [{ kind: 'HEALTH', id: 'h-1', version: 1 }],
          }) as never,
          actor(HOD),
        ),
      422,
      WL_CODES.SOURCE_FORBIDDEN,
    );
    // Then no pay, discipline or employment record changed
    expect(recorded.effects).toEqual({
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    });
    expect(JSON.stringify(w.rows('staff'))).toBe(before);
    expect(w.rows('payroll_time_inputs')).toEqual([]);
    // And the employee is still eligible and active: nothing derived a status from the rating
    const eligible = await hod.eligibleHod(T, O1, schoolO1);
    expect(eligible.map((e) => e.id)).toContain(S1);
    // And the employee can inspect the evidence, respond and appeal
    const view = await w.wl.assessment(recorded.assessment_id, actor(U1));
    expect(view).toMatchObject({ can_respond: true, can_appeal: true });
    await w.wl.respond(
      recorded.assessment_id,
      {
        assessment_version: 1,
        kind: 'RESPONSE',
        body: 'My view',
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.wl.appeal(
      recorded.assessment_id,
      { assessment_version: 1, body: 'I appeal', intent_id: intent() },
      actor(U1),
    );
    expect(w.rows('performance_responses').map((r) => r.kind)).toEqual([
      'RESPONSE',
      'APPEAL',
    ]);
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay', async () => {
    const w = createWorld();
    const hod = school(w);
    await publishCriteria(w);
    // Given an authorized assessor chosen from the eligible heads of department
    const assessor = (await hod.eligibleHod(T, O1, schoolO1)).find((c) =>
      c.user_roles.some((r) => r.role === 'hod'),
    );
    expect(assessor?.id).toBe(S3);
    // When the assessor records an assessment and the request is replayed
    const dto = assessment(S1) as never;
    const first = await w.wl.assess(dto, actor(HOD));
    const replay = await w.wl.assess(dto, actor(HOD));
    // Then replay preserves one assessment and the exact criteria are retained
    expect(replay).toMatchObject({
      replayed: true,
      assessment_id: first.assessment_id,
    });
    expect(w.rows('performance_assessments')).toHaveLength(1);
    expect(w.rows('performance_assessment_versions')[0]).toMatchObject({
      reasons: 'Observed three lessons',
      criteria_version_id: expect.any(String),
    });
    // And an assessor cannot assess themselves
    await refused(
      () => w.wl.assess(assessment(S3) as never, actor(HOD)),
      409,
      WL_CODES.ASSESSMENT_CONFLICT,
    );
    // And a correction links the prior version, a stale one is refused
    const fix = await w.wl.assess(
      assessment(S1, {
        assessment_id: first.assessment_id,
        expected_version: 1,
        corrects_version: 1,
        reasons: 'Corrected',
      }) as never,
      actor(HOD),
    );
    expect(fix.version).toBe(2);
    expect(w.rows('performance_assessment_versions')[1]).toMatchObject({
      corrects_version: 1,
    });
    await refused(
      () =>
        w.wl.assess(
          assessment(S1, {
            assessment_id: first.assessment_id,
            expected_version: 1,
            corrects_version: 1,
          }) as never,
          actor(HOD),
        ),
      409,
      WL_CODES.ASSESSMENT_STALE,
    );
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet', async () => {
    const w = createWorld();
    const hod = school(w);
    const prepare = (staff_id: string, user: string) =>
      w.hod.prepareTimesheet(
        {
          staff_id,
          period_start: '2026-03-09',
          period_end: '2026-03-09',
          intent_id: intent(),
        },
        actor(user),
      );
    // Given the head of department and a teacher of the department each have a draft timesheet
    expect((await hod.eligibleHod(T, O1, schoolO1)).map((e) => e.id)).toEqual(
      expect.arrayContaining([S1, S3]),
    );
    const teacher = await prepare(S1, HOD);
    const own = await prepare(S3, HQ);
    // When clock events and schedule totals are computed, the result is only a draft
    expect(teacher).toMatchObject({ state: 'DRAFT', version: 1 });
    expect(teacher.approved_by ?? null).toBeNull();
    // Then the head of department cannot approve their own timesheet
    await refused(
      () =>
        w.hod.approveTimesheet(
          own.id,
          { expected_version: 1, review: {}, intent_id: intent() } as never,
          actor(HOD),
        ),
      403,
      WL_CODES.TIMESHEET_SELF_APPROVAL,
    );
    // And approval of a colleague creates a NEW version and keeps the draft
    const approved = await w.hod.approveTimesheet(
      teacher.id,
      { expected_version: 1, review: {}, intent_id: intent() } as never,
      actor(HOD),
    );
    expect(approved).toMatchObject({
      version: 2,
      state: 'APPROVED',
      approved_by: HOD,
    });
    expect(
      w.rows('timesheet_versions').filter((v) => v.timesheet_id === teacher.id),
    ).toHaveLength(2);
    // And a stale version needs a fresh review
    await refused(
      () =>
        w.hod.approveTimesheet(
          teacher.id,
          { expected_version: 1, review: {}, intent_id: intent() } as never,
          actor(ADMIN),
        ),
      409,
      WL_CODES.TIMESHEET_STALE,
    );
  });
});
