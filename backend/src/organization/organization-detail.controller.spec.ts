import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationDetailController } from './organization-detail.controller';
import { OrganizationDetailService } from './organization-detail.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';

describe('OrganizationDetailController', () => {
  let controller: OrganizationDetailController;

  const mockService = {
    getDetailedConfig: jest.fn(),
    getTranslations: jest.fn(),
    getSchoolParents: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationDetailController],
      providers: [
        { provide: OrganizationDetailService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationDetailController>(
      OrganizationDetailController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── authz: getSchoolParents must be staff-only (HIGH PII exposure fix) ──
  describe('@Roles metadata', () => {
    it('getSchoolParents is role-gated to ADMIN/PRINCIPAL/TEACHER/HOD (no @SkipRoles)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ]);
    });

    it('getSchoolParents no longer carries @SkipRoles (any-tenant-user bypass removed)', () => {
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(skip).toBeUndefined();
    });

    it('getSchoolParents must NOT include STUDENT or PARENT', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });
  });

  describe('getDetailedConfig', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const cfg = { id: 'tenant-1', tenant_id: 'tenant-1' };
      mockService.getDetailedConfig.mockReturnValue(cfg);

      const result = controller.getDetailedConfig(user);

      expect(mockService.getDetailedConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(cfg);
    });
  });

  describe('getTranslations', () => {
    it('delegates with the language query', () => {
      mockService.getTranslations.mockReturnValue([]);

      const result = controller.getTranslations(user, 'sw');

      expect(mockService.getTranslations).toHaveBeenCalledWith(
        'user-1',
        'sw',
        'tenant-1',
      );
      expect(result).toEqual([]);
    });

    it('delegates with undefined language when omitted', () => {
      mockService.getTranslations.mockReturnValue([]);

      controller.getTranslations(user);

      expect(mockService.getTranslations).toHaveBeenCalledWith(
        'user-1',
        undefined,
        'tenant-1',
      );
    });
  });

  describe('getSchoolParents', () => {
    it('delegates with sub, schoolId and jwt tenant', () => {
      const rows = [{ id: 'g1' }];
      mockService.getSchoolParents.mockReturnValue(rows);

      const req = {
        organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
      } as never;
      const result = controller.getSchoolParents(user, 'school-1', req);

      expect(mockService.getSchoolParents).toHaveBeenCalledWith(
        'user-1',
        'school-1',
        'tenant-1',
        req.organizationScope,
      );
      expect(result).toBe(rows);
    });
  });
});
