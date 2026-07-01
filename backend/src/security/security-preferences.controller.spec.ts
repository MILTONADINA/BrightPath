import { Test, TestingModule } from '@nestjs/testing';
import { SecurityPreferencesController } from './security-preferences.controller';
import { SecurityPreferencesService } from './security-preferences.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityPreferencesController', () => {
  let controller: SecurityPreferencesController;

  const prefs = {
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
  };

  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityPreferencesController],
      providers: [
        { provide: SecurityPreferencesService, useValue: prefs },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityPreferencesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getPreferences delegates with the caller sub from the JWT', async () => {
    prefs.getPreferences.mockResolvedValue({ two_factor_enabled: false });
    await controller.getPreferences(req);
    expect(prefs.getPreferences).toHaveBeenCalledWith('u-1');
  });

  it('updatePreferences forwards the DTO body scoped to the caller sub', async () => {
    prefs.updatePreferences.mockResolvedValue({ two_factor_enabled: true });
    await controller.updatePreferences(req, {
      two_factor_enabled: true,
      profile_visibility: 'private',
    } as any);
    expect(prefs.updatePreferences).toHaveBeenCalledWith('u-1', {
      two_factor_enabled: true,
      profile_visibility: 'private',
    });
  });
});
