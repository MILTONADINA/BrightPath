import { Test, TestingModule } from '@nestjs/testing';
import { SettingsDataPrivacyController } from './settings-data-privacy.controller';
import { SettingsDataPrivacyService } from './settings-data-privacy.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SettingsDataPrivacyController', () => {
  let controller: SettingsDataPrivacyController;

  const service = {
    requestDataDeletion: jest
      .fn()
      .mockResolvedValue({ id: 'r-1', status: 'pending', requested_at: 'now' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsDataPrivacyController],
      providers: [{ provide: SettingsDataPrivacyService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SettingsDataPrivacyController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = (user?: Record<string, unknown>) =>
    ({ user: user ?? { sub: 'u1', tenant_id: 't-1' } }) as any;

  it('derives tenant + requester from the JWT, not the body', () => {
    controller.requestDeletion(
      { reason: 'x' },
      req({ sub: 'u9', tenant_id: 'real' }),
    );
    expect(service.requestDataDeletion).toHaveBeenCalledWith('real', 'u9', {
      reason: 'x',
    });
  });

  it('ignores a forged tenant_id in the body', () => {
    const forged = { reason: 'x', tenant_id: 'attacker' } as any;
    controller.requestDeletion(forged, req({ sub: 'u1', tenant_id: 'real' }));
    expect(service.requestDataDeletion.mock.calls[0][0]).toBe('real');
  });
});
