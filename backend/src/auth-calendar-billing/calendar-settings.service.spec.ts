import { Test, TestingModule } from '@nestjs/testing';
import { CalendarSettingsWriteService } from './calendar-settings.service';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CalendarSettingsWriteService', () => {
  let service: CalendarSettingsWriteService;
  let prisma: {
    tenants: { findUnique: jest.Mock; update: jest.Mock };
    $executeRaw: jest.Mock;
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
      // Atomic jsonb_set merge (1 row = tenant exists) — the read-modify-write
      // findUnique/update path is gone.
      $executeRaw: jest.fn().mockResolvedValue(1),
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

  it('returns null when the tenant does not exist (0 rows affected)', async () => {
    prisma.$executeRaw.mockResolvedValue(0);
    const result = await service.saveCalendarSettings('t-1', overrides);
    expect(result).toBeNull();
    expect(read.getCalendarSettings).not.toHaveBeenCalled();
  });

  it('atomically merges ONLY settings.calendar (jsonb_set) and re-reads', async () => {
    prisma.$executeRaw.mockResolvedValue(1);
    const fresh = { id: 't-1', tenant_id: 't-1', country_code: 'KE' };
    read.getCalendarSettings.mockResolvedValue(fresh);

    const result = await service.saveCalendarSettings('t-1', overrides);

    // One atomic statement, NOT a whole-column read-modify-write.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenants.update).not.toHaveBeenCalled();
    // The bound values carry the calendar sub-key path + the overrides + tenant,
    // proving only that sub-key is touched (concurrent taxConfig/config saves
    // are not clobbered).
    const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
    expect(sql.values).toContain('{calendar}');
    expect(sql.values).toContain(JSON.stringify(overrides));
    expect(sql.values).toContain('t-1');
    expect(result).toBe(fresh);
    expect(read.getCalendarSettings).toHaveBeenCalledWith('t-1');
  });
});
