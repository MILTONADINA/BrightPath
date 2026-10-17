import { Test, TestingModule } from '@nestjs/testing';
import { StaffHodController } from './staff-hod.controller';
import { StaffHodService } from './staff-hod.service';
import { WorkAndLeaveHelper } from './work-and-leave.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { randomUUID } from 'node:crypto';
import { WorkAndLeaveController } from './work-and-leave.controller';
import * as D from './dto/work-and-leave.dto';
import {
  routeLines,
  routesOf,
  validates,
} from '../../test/support/work-and-leave-memory-db';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('StaffHodController', () => {
  let controller: StaffHodController;

  const mockHodService = {
    resolveTenantId: jest.fn(),
    listAssignments: jest.fn(),
    orphanedCount: jest.fn(),
    eligibleHod: jest.fn(),
    departmentPresets: jest.fn(),
    institutionLevel: jest.fn(),
  };

  const mockWl = {
    prepareTimesheet: jest.fn(),
    getTimesheet: jest.fn(),
    decideTimesheet: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffHodController],
      providers: [
        { provide: StaffHodService, useValue: mockHodService },
        { provide: WorkAndLeaveHelper, useValue: mockWl },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StaffHodController>(StaffHodController);
    mockHodService.resolveTenantId.mockResolvedValue('tenant-1');
  });

  afterEach(() => jest.clearAllMocks());

  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope,
  } as never;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('listAssignments', () => {
    it('resolves tenant from JWT and forwards departmentId', async () => {
      mockHodService.listAssignments.mockResolvedValue([{ id: 'a1' }]);
      const result = await controller.listAssignments(req, {
        departmentId: 'd1',
      });
      expect(mockHodService.resolveTenantId).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      expect(mockHodService.listAssignments).toHaveBeenCalledWith(
        'tenant-1',
        { departmentId: 'd1' },
        organizationScope,
      );
      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('passes undefined departmentId when absent', async () => {
      mockHodService.listAssignments.mockResolvedValue([]);
      await controller.listAssignments(req, {});
      expect(mockHodService.listAssignments).toHaveBeenCalledWith(
        'tenant-1',
        {},
        organizationScope,
      );
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockHodService.listAssignments.mockResolvedValue([]);
      await controller.listAssignments({} as never, {});
      expect(mockHodService.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('orphanedCount', () => {
    it('returns the orphaned count', async () => {
      mockHodService.orphanedCount.mockResolvedValue({ count: 2 });
      const result = await controller.orphanedCount(req);
      expect(mockHodService.orphanedCount).toHaveBeenCalledWith(
        'tenant-1',
        organizationScope,
      );
      expect(result).toEqual({ count: 2 });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockHodService.orphanedCount.mockResolvedValue({ count: 0 });
      await controller.orphanedCount({} as never);
      expect(mockHodService.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('eligibleHod', () => {
    it('forwards schoolId', async () => {
      mockHodService.eligibleHod.mockResolvedValue([{ id: 's1' }]);
      const result = await controller.eligibleHod(req, { schoolId: 'sch-1' });
      expect(mockHodService.eligibleHod).toHaveBeenCalledWith(
        'tenant-1',
        'sch-1',
        organizationScope,
      );
      expect(result).toEqual([{ id: 's1' }]);
    });

    it('passes undefined schoolId when absent', async () => {
      mockHodService.eligibleHod.mockResolvedValue([]);
      await controller.eligibleHod(req, {});
      expect(mockHodService.eligibleHod).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        organizationScope,
      );
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockHodService.eligibleHod.mockResolvedValue([]);
      await controller.eligibleHod({} as never, {});
      expect(mockHodService.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  describe('departmentPresets', () => {
    it('forwards the level', () => {
      mockHodService.departmentPresets.mockReturnValue([{ id: 'sci' }]);
      const result = controller.departmentPresets({ level: 'secondary' });
      expect(mockHodService.departmentPresets).toHaveBeenCalledWith(
        'secondary',
      );
      expect(result).toEqual([{ id: 'sci' }]);
    });

    it('forwards undefined level', () => {
      mockHodService.departmentPresets.mockReturnValue([]);
      controller.departmentPresets({});
      expect(mockHodService.departmentPresets).toHaveBeenCalledWith(undefined);
    });
  });

  describe('institutionLevel', () => {
    it('returns the resolved level', async () => {
      mockHodService.institutionLevel.mockResolvedValue({ level: 'secondary' });
      const result = await controller.institutionLevel(req);
      expect(mockHodService.institutionLevel).toHaveBeenCalledWith(
        'tenant-1',
        organizationScope,
      );
      expect(result).toEqual({ level: 'secondary' });
    });

    it('handles a request with no user (?? fallback)', async () => {
      mockHodService.institutionLevel.mockResolvedValue({ level: null });
      await controller.institutionLevel({} as never);
      expect(mockHodService.resolveTenantId).toHaveBeenCalledWith(
        undefined,
        undefined,
      );
    });
  });

  it.each([
    'listAssignments',
    'orphanedCount',
    'eligibleHod',
    'departmentPresets',
    'institutionLevel',
  ] as const)('%s admits the contracted leadership roles', (method) => {
    expect(Reflect.getMetadata(ROLES_KEY, controller[method])).toEqual([
      UserRole.ADMIN,
      UserRole.PRINCIPAL,
      UserRole.DEPUTY_PRINCIPAL,
    ]);
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const uuid = () => randomUUID();
  const assessment = {
    staff_id: uuid(),
    criteria_version: 1,
    purpose: 'PERFORMANCE_REVIEW',
    ratings: { C1: 2 },
    reasons: 'Observed three lessons',
    sources: [{ kind: 'OBSERVATION_NOTES', id: uuid(), version: 1 }],
    expected_version: 0,
    intent_id: uuid(),
  };
  const byHandler = (handler: string) =>
    routesOf(WorkAndLeaveController).find((r) => r.handler === handler);

  it('BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment', async () => {
    // No route couples an assessment to pay, promotion, discipline or termination.
    const lines = [
      ...routeLines(WorkAndLeaveController),
      ...routeLines(StaffHodController),
    ];
    expect(
      lines.filter(
        (r) =>
          /assess|rating|performance/i.test(r) &&
          /pay|promot|disciplin|terminat|salary/i.test(r),
      ),
    ).toEqual([]);
    // The assessment body refuses any effect field: a rating can only be a record.
    await expect(validates(D.AssessmentDto, assessment)).resolves.toBeDefined();
    for (const effect of [
      'pay',
      'promotion',
      'discipline',
      'termination',
      'salary',
      'employment_status',
    ]) {
      await expect(
        validates(D.AssessmentDto, { ...assessment, [effect]: 'APPLY' }),
      ).rejects.toBeDefined();
    }
    // Health, protected traits and opaque analytics are never an assessment input.
    expect(D.ASSESSMENT_SOURCE_KINDS.join(' ')).not.toMatch(
      /HEALTH|PROTECTED|OPAQUE|ANALYTIC/,
    );
    await expect(
      validates(D.CriteriaDto, {
        organization_id: uuid(),
        expected_version: 0,
        effective_from: '2026-01-01',
        criteria: [{ code: 'C1', label: 'Planning' }],
        permitted_sources: ['HEALTH'],
        intent_id: uuid(),
      }),
    ).rejects.toBeDefined();
    // The employee reads, responds and appeals through their own operations; the
    // assessor operation is line management only and criteria are HR only.
    expect(byHandler('assess')).toMatchObject({
      verb: 'POST',
      path: 'staff/assessments',
      roles: D.MANAGER_ROLES,
    });
    expect(byHandler('criteria')).toMatchObject({
      path: 'staff/assessments/criteria',
      roles: D.HR_ROLES,
    });
    for (const handler of ['assessment', 'respond', 'appeal']) {
      expect(byHandler(handler)?.selfService).toBe(true);
    }
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay', async () => {
    // The exact criteria version, each source with its version, the assessment
    // version the caller saw and a durable intent are all mandatory.
    for (const field of [
      'criteria_version',
      'sources',
      'expected_version',
      'intent_id',
      'reasons',
      'ratings',
    ]) {
      const { [field]: _omit, ...rest } = assessment as Record<string, unknown>;
      void _omit;
      await expect(validates(D.AssessmentDto, rest)).rejects.toBeDefined();
    }
    await expect(
      validates(D.AssessmentDto, {
        ...assessment,
        sources: [{ kind: 'OBSERVATION_NOTES', id: uuid() }],
      }),
    ).rejects.toBeDefined();
    // A correction links the prior version; a conflict can be declared, not hidden.
    await expect(
      validates(D.AssessmentDto, {
        ...assessment,
        assessment_id: uuid(),
        expected_version: 1,
        corrects_version: 1,
        declared_conflict: true,
      }),
    ).resolves.toMatchObject({ corrects_version: 1, declared_conflict: true });
    // The employee's response and appeal name the assessment version they answer.
    await expect(
      validates(D.AssessmentResponseDto, {
        kind: 'ACCOMMODATION',
        body: 'A later slot',
        intent_id: uuid(),
      }),
    ).rejects.toBeDefined();
    await expect(
      validates(D.AssessmentAppealDto, {
        assessment_version: 1,
        body: 'I appeal',
        intent_id: uuid(),
      }),
    ).resolves.toBeDefined();
    expect(byHandler('respond')).toMatchObject({
      verb: 'POST',
      path: 'staff/assessments/:id/responses',
    });
    expect(byHandler('appeal')).toMatchObject({
      verb: 'POST',
      path: 'staff/assessments/:id/appeals',
    });
  });
});
