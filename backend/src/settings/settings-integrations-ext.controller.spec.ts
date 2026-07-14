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

  it('findEmailSettings passes the JWT sub', () => {
    controller.findEmailSettings(req());
    expect(mockService.findEmailSettings).toHaveBeenCalledWith('u1');
  });

  it('upsertEmailSettings passes sub + dto and ignores forged tenant', () => {
    const dto = { provider: 'smtp', tenant_id: 'attacker' } as any;
    controller.upsertEmailSettings(dto, req({ sub: 'u9', tenant_id: 'real' }));
    expect(mockService.upsertEmailSettings).toHaveBeenCalledWith('u9', dto);
  });

  it('testEmailConnection delegates the dto', () => {
    const dto = { smtp_host: 'h' } as any;
    expect(controller.testEmailConnection(dto)).toEqual({
      success: true,
      message: 'ok',
    });
    expect(mockService.testEmailConnection).toHaveBeenCalledWith(dto);
  });

  it('findSsoSettings passes the JWT sub', () => {
    controller.findSsoSettings(req());
    expect(mockService.findSsoSettings).toHaveBeenCalledWith('u1');
  });

  it('upsertSsoSettings passes sub + dto', () => {
    const dto = { provider_type: 'oauth' } as any;
    controller.upsertSsoSettings(dto, req());
    expect(mockService.upsertSsoSettings).toHaveBeenCalledWith('u1', dto);
  });
});
