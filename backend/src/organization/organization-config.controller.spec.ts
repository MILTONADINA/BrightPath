import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationConfigService } from './organization-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';

describe('OrganizationConfigController', () => {
  let controller: OrganizationConfigController;

  const mockService = {
    getSchoolsWithCounts: jest.fn(),
    getCountryPreset: jest.fn(),
    getTenantConfig: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationConfigController],
      providers: [
        { provide: OrganizationConfigService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationConfigController>(
      OrganizationConfigController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getSchoolsWithCounts', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const rows = [
        {
          id: 's1',
          name: 'Main',
          status: 'active',
          student_count: 1,
          staff_count: 2,
        },
      ];
      mockService.getSchoolsWithCounts.mockReturnValue(rows);

      const result = controller.getSchoolsWithCounts(user);

      expect(mockService.getSchoolsWithCounts).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(rows);
    });
  });

  describe('getCountryPreset', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const ref = { country_preset_id: 'KE' };
      mockService.getCountryPreset.mockReturnValue(ref);

      const result = controller.getCountryPreset(user);

      expect(mockService.getCountryPreset).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(ref);
    });
  });

  describe('getTenantConfig', () => {
    it('delegates to the service with sub, path tenantId and jwt tenant', () => {
      const env = { config: { theme: 'dark' } };
      mockService.getTenantConfig.mockReturnValue(env);

      const result = controller.getTenantConfig(user, 'tenant-1');

      expect(mockService.getTenantConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        'tenant-1',
      );
      expect(result).toBe(env);
    });
  });
});
