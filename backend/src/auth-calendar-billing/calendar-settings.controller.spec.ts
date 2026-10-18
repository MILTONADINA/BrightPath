import { Test, TestingModule } from '@nestjs/testing';
import { CalendarSettingsController } from './calendar-settings.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { CalendarSettingsWriteService } from './calendar-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';

describe('CalendarSettingsController', () => {
  let controller: CalendarSettingsController;
  let service: { getTenantId: jest.Mock; getCalendarSettings: jest.Mock };
  let writeService: { getTenantId: jest.Mock; saveCalendarSettings: jest.Mock };

  beforeEach(async () => {
    service = {
      getTenantId: jest.fn(),
      getCalendarSettings: jest.fn(),
    };
    writeService = {
      getTenantId: jest.fn(),
      saveCalendarSettings: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CalendarSettingsController],
      providers: [
        { provide: AuthCalendarBillingService, useValue: service },
        { provide: CalendarSettingsWriteService, useValue: writeService },
      ],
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

  it('resolves the tenant from the JWT then saves the calendar settings', async () => {
    writeService.getTenantId.mockResolvedValue('t-1');
    const dto = {
      weekend_days: [0, 6],
      work_week_start: 1,
      academic_year_start_month: 9,
    };
    const saved = { id: 't-1', tenant_id: 't-1', ...dto };
    writeService.saveCalendarSettings.mockResolvedValue(saved);

    const result = await controller.updateSettings(
      {
        user: { sub: 'u-1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      dto,
    );

    expect(writeService.getTenantId).toHaveBeenCalledWith('u-1');
    expect(writeService.saveCalendarSettings).toHaveBeenCalledWith('t-1', dto);
    expect(result).toBe(saved);
  });

  it('rejects a school-scoped role grant for tenant-wide calendar settings', async () => {
    await expect(
      controller.updateSettings(
        {
          user: { sub: 'u-1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-1'],
          },
        } as never,
        {
          weekend_days: [0, 6],
          work_week_start: 1,
          academic_year_start_month: 9,
        },
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(writeService.getTenantId).not.toHaveBeenCalled();
    expect(writeService.saveCalendarSettings).not.toHaveBeenCalled();
  });
});
