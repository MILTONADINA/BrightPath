import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationConfigService } from './organization-config.service';
import { OrganizationConfigWriteService } from './organization-config-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OrganizationConfigController', () => {
  let controller: OrganizationConfigController;

  const mockService = {
    getSchoolsWithCounts: jest.fn(),
    getCountryPreset: jest.fn(),
    getTenantConfig: jest.fn(),
  };

  const mockWriteService = {
    saveTenantConfig: jest.fn(),
    getTierDetails: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationConfigController],
      providers: [
        { provide: OrganizationConfigService, useValue: mockService },
        {
          provide: OrganizationConfigWriteService,
          useValue: mockWriteService,
        },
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

  describe('getTierDetails', () => {
    it('delegates to the write service with sub and jwt tenant', () => {
      const details = { tier: 'premium', limits: {}, features: {} };
      mockWriteService.getTierDetails.mockReturnValue(details);

      const result = controller.getTierDetails(user);

      expect(mockWriteService.getTierDetails).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(details);
    });
  });

  describe('saveTenantConfig', () => {
    it('persists the config envelope scoped to the caller tenant', async () => {
      const env = { config: { privacy: true } };
      mockWriteService.saveTenantConfig.mockResolvedValue(env);

      const result = await controller.saveTenantConfig(user, 'tenant-1', {
        config: { privacy: true },
      });

      expect(mockWriteService.saveTenantConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { privacy: true },
        'tenant-1',
      );
      expect(result).toBe(env);
    });

    it('404s when the tenant is not the caller tenant', async () => {
      mockWriteService.saveTenantConfig.mockResolvedValue(null);

      await expect(
        controller.saveTenantConfig(user, 'other-tenant', { config: {} }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // R121: the tenant-wide config WRITE must be admin-gated (was @SkipRoles —
  // any STUDENT/PARENT could clobber school-wide config).
  describe('@Roles metadata', () => {
    it('saveTenantConfig preserves advertised ORG_ADMIN access (no @SkipRoles)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationConfigController.prototype.saveTenantConfig,
      );
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.PRINCIPAL,
        UserRole.ORG_ADMIN,
      ]);
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        OrganizationConfigController.prototype.saveTenantConfig,
      );
      expect(skip).toBeUndefined();
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });
  });
});
