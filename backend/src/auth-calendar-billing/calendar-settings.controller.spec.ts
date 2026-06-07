import { Test, TestingModule } from '@nestjs/testing';
import { CalendarSettingsController } from './calendar-settings.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CalendarSettingsController', () => {
  let controller: CalendarSettingsController;
  let service: { getTenantId: jest.Mock; getCalendarSettings: jest.Mock };

  beforeEach(async () => {
    service = {
      getTenantId: jest.fn(),
      getCalendarSettings: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CalendarSettingsController],
      providers: [{ provide: AuthCalendarBillingService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CalendarSettingsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('resolves the tenant then returns its calendar settings', async () => {
    service.getTenantId.mockResolvedValue('t-1');
    const settings = { id: 't-1', tenant_id: 't-1', country_code: 'KE' };
    service.getCalendarSettings.mockResolvedValue(settings);

    const result = await controller.getSettings({ sub: 'u-1' });

    expect(result).toBe(settings);
    expect(service.getTenantId).toHaveBeenCalledWith('u-1');
    expect(service.getCalendarSettings).toHaveBeenCalledWith('t-1');
  });

  it('returns null when no settings are available', async () => {
    service.getTenantId.mockResolvedValue(null);
    service.getCalendarSettings.mockResolvedValue(null);
    const result = await controller.getSettings({ sub: 'u-1' });
    expect(result).toBeNull();
  });
});
