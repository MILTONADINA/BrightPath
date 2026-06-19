import { Test, TestingModule } from '@nestjs/testing';
import { CalendarSettingsWriteService } from './calendar-settings.service';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CalendarSettingsWriteService', () => {
  let service: CalendarSettingsWriteService;
  let prisma: {
    tenants: { findUnique: jest.Mock; update: jest.Mock };
  };
  let read: {
    getTenantId: jest.Mock;
    getCalendarSettings: jest.Mock;
  };

  const overrides = {
    weekend_days: [0, 6],
    work_week_start: 1,
    academic_year_start_month: 9,
  };

  beforeEach(async () => {
    prisma = {
      tenants: { findUnique: jest.fn(), update: jest.fn() },
    };
    read = {
      getTenantId: jest.fn(),
      getCalendarSettings: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarSettingsWriteService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuthCalendarBillingService, useValue: read },
      ],
    }).compile();
    service = module.get(CalendarSettingsWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates getTenantId to the read service', async () => {
    read.getTenantId.mockResolvedValue('t-1');
    await expect(service.getTenantId('u-1')).resolves.toBe('t-1');
    expect(read.getTenantId).toHaveBeenCalledWith('u-1');
  });

  it('returns null when tenant id is null (never touches the db)', async () => {
    const result = await service.saveCalendarSettings(null, overrides);
    expect(result).toBeNull();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('returns null when the tenant does not exist', async () => {
    prisma.tenants.findUnique.mockResolvedValue(null);
    const result = await service.saveCalendarSettings('t-1', overrides);
    expect(result).toBeNull();
    expect(prisma.tenants.update).not.toHaveBeenCalled();
  });

  it('merges calendar overrides into the existing settings blob and re-reads', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      settings: { branding: { logo: 'x' }, calendar: { weekend_days: [5] } },
    });
    prisma.tenants.update.mockResolvedValue({});
    const fresh = { id: 't-1', tenant_id: 't-1', country_code: 'KE' };
    read.getCalendarSettings.mockResolvedValue(fresh);

    const result = await service.saveCalendarSettings('t-1', overrides);

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: {
        settings: {
          branding: { logo: 'x' },
          calendar: overrides,
        },
      },
    });
    expect(result).toBe(fresh);
    expect(read.getCalendarSettings).toHaveBeenCalledWith('t-1');
  });

  it('handles a tenant with no prior settings blob', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ settings: null });
    prisma.tenants.update.mockResolvedValue({});
    read.getCalendarSettings.mockResolvedValue(null);

    await service.saveCalendarSettings('t-1', overrides);

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: { settings: { calendar: overrides } },
    });
  });

  it('starts from an empty blob when settings is truthy but not an object', async () => {
    // settings is a non-object truthy value (e.g. a legacy string) — the
    // `typeof === 'object'` arm is false, so we must fall back to {}.
    prisma.tenants.findUnique.mockResolvedValue({
      settings: 'legacy-string' as unknown,
    });
    prisma.tenants.update.mockResolvedValue({});
    read.getCalendarSettings.mockResolvedValue(null);

    await service.saveCalendarSettings('t-1', overrides);

    expect(prisma.tenants.update).toHaveBeenCalledWith({
      where: { id: 't-1' },
      data: { settings: { calendar: overrides } },
    });
  });
});
