import { Test, TestingModule } from '@nestjs/testing';
import { SettingsSystemController } from './settings-system.controller';
import { SettingsSystemService } from './settings-system.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SettingsSystemController', () => {
  let controller: SettingsSystemController;

  const mockService = {
    upsertSystemSetting: jest.fn().mockResolvedValue({ id: 's1' }),
    updateLocalization: jest.fn().mockResolvedValue({ id: 't-1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsSystemController],
      providers: [{ provide: SettingsSystemService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SettingsSystemController>(SettingsSystemController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = (user?: Record<string, unknown>) =>
    ({ user: user ?? { sub: 'u1', tenant_id: 't-1' } }) as any;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('upsertSystem derives tenant from JWT and passes key/value', () => {
    controller.upsertSystem(
      { setting_key: 'theme', setting_value: { dark: true } },
      req(),
    );
    expect(mockService.upsertSystemSetting).toHaveBeenCalledWith(
      't-1',
      'theme',
      { dark: true },
      'general',
      'u1',
    );
  });

  it('upsertSystem ignores a body-supplied tenant_id', () => {
    const forged = {
      setting_key: 'k',
      setting_value: {},
      tenant_id: 'attacker',
    } as any;
    controller.upsertSystem(forged, req({ sub: 'u9', tenant_id: 'real' }));
    expect(mockService.upsertSystemSetting.mock.calls[0][0]).toBe('real');
  });

  it('updateTenant patches only the caller tenant', () => {
    controller.updateTenant({ currency: 'NGN' }, req());
    expect(mockService.updateLocalization).toHaveBeenCalledWith('t-1', {
      currency: 'NGN',
    });
  });
});
