import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationSettingsController } from './organization-settings.controller';
import { OrganizationSettingsReadService } from './organization-settings-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OrganizationSettingsController', () => {
  let controller: OrganizationSettingsController;

  const mockService = {
    getConfig: jest.fn(),
    getTier: jest.fn(),
    getSchoolId: jest.fn(),
    getSettings: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationSettingsController],
      providers: [
        { provide: OrganizationSettingsReadService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrganizationSettingsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getConfig delegates with sub and jwt tenant', () => {
    const cfg = { id: 'tenant-1', tenant_id: 'tenant-1' };
    mockService.getConfig.mockReturnValue(cfg);
    expect(controller.getConfig(user)).toBe(cfg);
    expect(mockService.getConfig).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it('getTier delegates with sub and jwt tenant', () => {
    const tier = { tier: 'premium' };
    mockService.getTier.mockReturnValue(tier);
    expect(controller.getTier(user)).toBe(tier);
    expect(mockService.getTier).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it('getSchoolId delegates with sub and jwt tenant', () => {
    const s = { school_id: 's1' };
    mockService.getSchoolId.mockReturnValue(s);
    expect(controller.getSchoolId(user)).toBe(s);
    expect(mockService.getSchoolId).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it('getSettings delegates with sub and jwt tenant', () => {
    const s = { id: 's1', name: 'Main', currency: 'KES' };
    mockService.getSettings.mockReturnValue(s);
    expect(controller.getSettings(user)).toBe(s);
    expect(mockService.getSettings).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it('reads are @SkipRoles (self-scoped, tenant-derived)', () => {
    for (const handler of [
      OrganizationSettingsController.prototype.getConfig,
      OrganizationSettingsController.prototype.getTier,
      OrganizationSettingsController.prototype.getSchoolId,
      OrganizationSettingsController.prototype.getSettings,
    ]) {
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
    }
  });
});
