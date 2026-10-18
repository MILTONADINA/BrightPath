import { Test, TestingModule } from '@nestjs/testing';
import { SettingsIntegrationsExtController } from './settings-integrations-ext.controller';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SettingsIntegrationsExtController', () => {
  let controller: SettingsIntegrationsExtController;

  const mockService = {
    findCountryById: jest.fn().mockResolvedValue({ id: 'KE' }),
    roleDescriptions: jest.fn().mockReturnValue([{ role_key: 'owner' }]),
    findEmailSettings: jest.fn().mockResolvedValue({ id: 'e1' }),
    upsertEmailSettings: jest.fn().mockResolvedValue({ id: 'e1' }),
    testEmailConnection: jest
      .fn()
      .mockReturnValue({ success: true, message: 'ok' }),
    findSsoSettings: jest.fn().mockResolvedValue({ id: 's1' }),
    upsertSsoSettings: jest.fn().mockResolvedValue({ id: 's1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsIntegrationsExtController],
      providers: [
        { provide: SettingsIntegrationsExtService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SettingsIntegrationsExtController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = (user?: Record<string, unknown>) =>
    ({ user: user ?? { sub: 'u1', tenant_id: 't-1' } }) as any;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findCountryById delegates with the raw code param', () => {
    controller.findCountryById('KE');
    expect(mockService.findCountryById).toHaveBeenCalledWith('KE');
  });

  it('roleDescriptions delegates to the service', () => {
    expect(controller.roleDescriptions()).toEqual([{ role_key: 'owner' }]);
    expect(mockService.roleDescriptions).toHaveBeenCalledTimes(1);
  });

  it('findEmailSettings passes the guard-established tenant', () => {
    controller.findEmailSettings(req());
    expect(mockService.findEmailSettings).toHaveBeenCalledWith('t-1');
  });

  it('upsertEmailSettings passes request tenant + dto and ignores forged tenant', () => {
    const dto = { provider: 'smtp', tenant_id: 'attacker' } as any;
    controller.upsertEmailSettings(dto, req({ sub: 'u9', tenant_id: 'real' }));
    expect(mockService.upsertEmailSettings).toHaveBeenCalledWith('real', dto);
  });

  it('keeps the tenant authorized by the guard if the user tenant later differs', () => {
    const request = {
      tenantId: 'tenant-a-authorized-tag',
      user: { sub: 'u-race', tenant_id: 'tenant-b-mutated-tag' },
    } as any;

    controller.findEmailSettings(request);

    expect(mockService.findEmailSettings).toHaveBeenCalledWith(
      'tenant-a-authorized-tag',
    );
    expect(mockService.findEmailSettings).not.toHaveBeenCalledWith(
      'tenant-b-mutated-tag',
    );
  });

  it('testEmailConnection delegates the dto', () => {
    const dto = { smtp_host: 'h' } as any;
    expect(controller.testEmailConnection(dto)).toEqual({
      success: true,
      message: 'ok',
    });
    expect(mockService.testEmailConnection).toHaveBeenCalledWith(dto);
  });

  it('findSsoSettings passes the request tenant', () => {
    controller.findSsoSettings(req());
    expect(mockService.findSsoSettings).toHaveBeenCalledWith('t-1');
  });

  it('upsertSsoSettings passes tenant + dto', () => {
    const dto = { provider_type: 'oauth' } as any;
    controller.upsertSsoSettings(dto, req());
    expect(mockService.upsertSsoSettings).toHaveBeenCalledWith('t-1', dto);
  });
});
