import { Test, TestingModule } from '@nestjs/testing';
import { StaffHodController } from './staff-hod.controller';
import { StaffHodService } from './staff-hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffHodController],
      providers: [{ provide: StaffHodService, useValue: mockHodService }],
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
