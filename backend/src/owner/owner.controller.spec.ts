import { Test, TestingModule } from '@nestjs/testing';
import { OwnerController } from './owner.controller';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OwnerController', () => {
  let controller: OwnerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OwnerController],
      providers: [
        { provide: OwnerService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OwnerController>(OwnerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Record<string, unknown>) =>
    ({ user: { tenant_id: 'tenant-1', sub: 'user-1', userId: 'user-1', ...overrides } }) as any;

  const getMockOwnerService = () => controller['ownerService'] as any;

  // =========================================================================
  // ORGANIZATIONS
  // =========================================================================
  describe('findOrganizations', () => {
    it('should return organizations scoped by tenant', async () => {
      getMockOwnerService().findOrganizations = jest.fn().mockResolvedValue([{ id: 'org-1' }]);

      const result = await controller.findOrganizations(mockReq());

      expect(getMockOwnerService().findOrganizations).toHaveBeenCalledWith('tenant-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('findOrganization', () => {
    it('should return a single organization by ID', async () => {
      getMockOwnerService().findOrganization = jest.fn().mockResolvedValue({ id: 'org-1' });

      const result = await controller.findOrganization('org-1');

      expect(getMockOwnerService().findOrganization).toHaveBeenCalledWith('org-1');
      expect(result.id).toBe('org-1');
    });
  });

  describe('findOrganizationSchools', () => {
    it('should return schools for an organization', async () => {
      getMockOwnerService().findOrganizationSchools = jest.fn().mockResolvedValue([{ id: 's1' }]);

      const result = await controller.findOrganizationSchools('org-1');

      expect(getMockOwnerService().findOrganizationSchools).toHaveBeenCalledWith('org-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('createSchool', () => {
    it('should create school under an organization', async () => {
      getMockOwnerService().createSchool = jest.fn().mockResolvedValue({ id: 's1' });

      const dto = { name: 'Test School' };
      const result = await controller.createSchool('org-1', dto as any, mockReq());

      expect(getMockOwnerService().createSchool).toHaveBeenCalledWith('org-1', 'tenant-1', dto);
      expect(result.id).toBe('s1');
    });
  });

  describe('getAvailablePrincipals', () => {
    it('should return available principals', async () => {
      getMockOwnerService().getAvailablePrincipals = jest.fn().mockResolvedValue([]);

      const result = await controller.getAvailablePrincipals('org-1');

      expect(getMockOwnerService().getAvailablePrincipals).toHaveBeenCalledWith('org-1');
      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // NETWORK STATS
  // =========================================================================
  describe('getNetworkStats', () => {
    it('should return network stats', async () => {
      getMockOwnerService().getNetworkStats = jest.fn().mockResolvedValue({ schools: 5 });

      const result = await controller.getNetworkStats(mockReq());

      expect(getMockOwnerService().getNetworkStats).toHaveBeenCalledWith('tenant-1');
      expect(result.schools).toBe(5);
    });
  });

  describe('getNetworkSubscription', () => {
    it('should return subscription details', async () => {
      getMockOwnerService().getNetworkSubscription = jest.fn().mockResolvedValue({ plan: 'pro' });

      const result = await controller.getNetworkSubscription(mockReq());

      expect(getMockOwnerService().getNetworkSubscription).toHaveBeenCalledWith('tenant-1');
      expect(result.plan).toBe('pro');
    });
  });

  describe('getAggregatedMetrics', () => {
    it('should pass date range when both start and end provided', async () => {
      getMockOwnerService().getAggregatedMetrics = jest.fn().mockResolvedValue({});

      await controller.getAggregatedMetrics('2024-01-01', '2024-12-31', mockReq());

      expect(getMockOwnerService().getAggregatedMetrics).toHaveBeenCalledWith('tenant-1', {
        start: '2024-01-01',
        end: '2024-12-31',
      });
    });

    it('should pass undefined dateRange when start/end are not both present', async () => {
      getMockOwnerService().getAggregatedMetrics = jest.fn().mockResolvedValue({});

      await controller.getAggregatedMetrics('2024-01-01', undefined, mockReq());

      expect(getMockOwnerService().getAggregatedMetrics).toHaveBeenCalledWith('tenant-1', undefined);
    });
  });

  // =========================================================================
  // SCHOOLS DIRECTORY
  // =========================================================================
  describe('findSchoolsDirectory', () => {
    it('should search schools with query', async () => {
      getMockOwnerService().findSchoolsDirectory = jest.fn().mockResolvedValue([]);

      await controller.findSchoolsDirectory('primary', mockReq());

      expect(getMockOwnerService().findSchoolsDirectory).toHaveBeenCalledWith('tenant-1', 'primary');
    });
  });

  describe('getSchoolsWithPrincipals', () => {
    it('should return schools with principals', async () => {
      getMockOwnerService().getSchoolsWithPrincipals = jest.fn().mockResolvedValue([]);

      await controller.getSchoolsWithPrincipals(mockReq());

      expect(getMockOwnerService().getSchoolsWithPrincipals).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('findSchool', () => {
    it('should find school by ID', async () => {
      getMockOwnerService().findSchoolById = jest.fn().mockResolvedValue({ id: 's1' });

      const result = await controller.findSchool('s1', mockReq());

      expect(getMockOwnerService().findSchoolById).toHaveBeenCalledWith('s1', 'tenant-1');
      expect(result.id).toBe('s1');
    });
  });

  describe('updateSchool', () => {
    it('should update school', async () => {
      getMockOwnerService().updateSchool = jest.fn().mockResolvedValue({ id: 's1' });

      await controller.updateSchool('s1', { name: 'New Name' } as any, mockReq());

      expect(getMockOwnerService().updateSchool).toHaveBeenCalledWith('s1', { name: 'New Name' }, 'tenant-1');
    });
  });

  describe('deleteSchool', () => {
    it('should delete school', async () => {
      getMockOwnerService().deleteSchool = jest.fn().mockResolvedValue({ id: 's1' });

      await controller.deleteSchool('s1', mockReq());

      expect(getMockOwnerService().deleteSchool).toHaveBeenCalledWith('s1', 'tenant-1');
    });
  });

  describe('assignPrincipal', () => {
    it('should assign principal to school', async () => {
      getMockOwnerService().assignPrincipal = jest.fn().mockResolvedValue({ success: true });

      await controller.assignPrincipal('s1', { userId: 'u1' } as any, mockReq());

      expect(getMockOwnerService().assignPrincipal).toHaveBeenCalledWith('s1', 'u1', 'tenant-1');
    });
  });

  describe('invitePrincipal', () => {
    it('should invite principal to school', async () => {
      getMockOwnerService().invitePrincipal = jest.fn().mockResolvedValue({ success: true });

      await controller.invitePrincipal('s1', { email: 'p@test.com', name: 'Principal' } as any);

      expect(getMockOwnerService().invitePrincipal).toHaveBeenCalledWith('s1', 'p@test.com', 'Principal');
    });
  });

  // =========================================================================
  // INSTITUTIONS
  // =========================================================================
  describe('getInstitutions', () => {
    it('should return institutions for tenant', async () => {
      getMockOwnerService().getInstitutions = jest.fn().mockResolvedValue([]);

      await controller.getInstitutions(mockReq());

      expect(getMockOwnerService().getInstitutions).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('createInstitution', () => {
    it('should create institution', async () => {
      getMockOwnerService().createInstitution = jest.fn().mockResolvedValue({ id: 'i1' });

      const dto = { name: 'New Institution' };
      await controller.createInstitution(dto as any, mockReq());

      expect(getMockOwnerService().createInstitution).toHaveBeenCalledWith(dto, 'tenant-1');
    });
  });

  // =========================================================================
  // OWNER CONTEXT
  // =========================================================================
  describe('getOwnerContext', () => {
    it('should use sub for userId', async () => {
      getMockOwnerService().getOwnerContext = jest.fn().mockResolvedValue({ organizations: [] });

      await controller.getOwnerContext(mockReq());

      expect(getMockOwnerService().getOwnerContext).toHaveBeenCalledWith('user-1');
    });

    it('should fallback to userId when sub is missing', async () => {
      getMockOwnerService().getOwnerContext = jest.fn().mockResolvedValue({});

      await controller.getOwnerContext({ user: { userId: 'uid-2' } } as any);

      expect(getMockOwnerService().getOwnerContext).toHaveBeenCalledWith('uid-2');
    });

    it('should use empty string when both sub and userId are missing', async () => {
      getMockOwnerService().getOwnerContext = jest.fn().mockResolvedValue({});

      await controller.getOwnerContext({ user: {} } as any);

      expect(getMockOwnerService().getOwnerContext).toHaveBeenCalledWith('');
    });
  });

  // =========================================================================
  // DASHBOARD
  // =========================================================================
  describe('getDashboardSchools', () => {
    it('should return dashboard schools with search', async () => {
      getMockOwnerService().getDashboardSchools = jest.fn().mockResolvedValue([]);

      await controller.getDashboardSchools('test', mockReq());

      expect(getMockOwnerService().getDashboardSchools).toHaveBeenCalledWith('tenant-1', 'test');
    });
  });

  describe('getDashboardMetrics', () => {
    it('should return dashboard metrics', async () => {
      getMockOwnerService().getDashboardMetrics = jest.fn().mockResolvedValue({});

      await controller.getDashboardMetrics(mockReq());

      expect(getMockOwnerService().getDashboardMetrics).toHaveBeenCalledWith('tenant-1');
    });
  });

  // =========================================================================
  // ANALYTICS
  // =========================================================================
  describe('getAggregatedReport', () => {
    it('should pass date range', async () => {
      getMockOwnerService().getAggregatedReport = jest.fn().mockResolvedValue({});

      await controller.getAggregatedReport('2024-01-01', '2024-06-30', mockReq());

      expect(getMockOwnerService().getAggregatedReport).toHaveBeenCalledWith('tenant-1', {
        start: '2024-01-01',
        end: '2024-06-30',
      });
    });

    it('should pass undefined dateRange without both params', async () => {
      getMockOwnerService().getAggregatedReport = jest.fn().mockResolvedValue({});

      await controller.getAggregatedReport(undefined, undefined, mockReq());

      expect(getMockOwnerService().getAggregatedReport).toHaveBeenCalledWith('tenant-1', undefined);
    });
  });

  describe('getSchoolComparison', () => {
    it('should return comparison analytics', async () => {
      getMockOwnerService().getSchoolComparison = jest.fn().mockResolvedValue({});

      await controller.getSchoolComparison('2024-01-01', '2024-12-31', mockReq());

      expect(getMockOwnerService().getSchoolComparison).toHaveBeenCalledWith('tenant-1', {
        start: '2024-01-01',
        end: '2024-12-31',
      });
    });
  });

  describe('getSharedResources', () => {
    it('should return shared resources', async () => {
      getMockOwnerService().getSharedResources = jest.fn().mockResolvedValue([]);

      await controller.getSharedResources(mockReq());

      expect(getMockOwnerService().getSharedResources).toHaveBeenCalledWith('tenant-1');
    });
  });
});
