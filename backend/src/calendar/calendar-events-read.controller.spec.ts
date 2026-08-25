import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { CalendarEventsReadController } from './calendar-events-read.controller';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CalendarEventsReadController', () => {
  let controller: CalendarEventsReadController;

  const mockCalendarService = {
    getEvents: jest.fn(),
    getUpcomingEvents: jest.fn(),
    getEventById: jest.fn(),
  };

  const mockPrismaService = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    // R120-26: the default window is now the TENANT-local calendar month
    // (INV-TIME-001), so the controller resolves tenants.timezone.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };

  const mockUser = { sub: 'user-1' };
  const mockRequest = {
    user: mockUser,
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CalendarEventsReadController],
      providers: [
        { provide: CalendarService, useValue: mockCalendarService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CalendarEventsReadController>(
      CalendarEventsReadController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== getTenantId (private, tested via endpoints) ==========

  describe('tenant resolution', () => {
    it('should throw UnauthorizedException when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValueOnce({
        tenant_id: null,
      });
      await expect(
        controller.getEvents({ sub: 'user-1' }, {} as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when profile not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(
        controller.getEvents({ sub: 'user-1' }, {} as any),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ========== getEvents ==========

  describe('getEvents', () => {
    it('should fetch events with date range and type filter', async () => {
      mockCalendarService.getEvents.mockResolvedValue([]);
      const query = {
        startDate: '2026-04-01',
        endDate: '2026-04-30',
        type: 'holiday',
      };
      await controller.getEvents(mockUser, query as any);
      expect(mockCalendarService.getEvents).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Date),
        expect.any(Date),
        expect.objectContaining({ type: 'holiday', userId: 'user-1' }),
      );
    });

    it('should default to current month when no dates provided', async () => {
      mockCalendarService.getEvents.mockResolvedValue([]);
      await controller.getEvents(mockUser, {} as any);
      expect(mockCalendarService.getEvents).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Date),
        expect.any(Date),
        expect.objectContaining({ userId: 'user-1' }),
      );
    });

    // ---- R120-26 (INV-TIME-001): @db.Date window, tenant-local month ----
    describe('default window boundaries (R120-26)', () => {
      const bounds = () => {
        const call = mockCalendarService.getEvents.mock.calls[0];
        return { start: call[1] as Date, end: call[2] as Date };
      };

      afterEach(() => jest.useRealTimers());

      it('REGRESSION: an event dated the 1st of the month is INSIDE the default window', async () => {
        // 09:15 UTC on 21 Sep. The old code did `new Date(); start.setDate(1)`,
        // which kept 09:15 — and calendar_events.start_date/end_date are
        // @db.Date (00:00:00+00), so the service's `end_date: { gte: start }`
        // dropped every event ending on the 1st, silently, on every page load.
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-09-21T09:15:00.000Z'));
        mockCalendarService.getEvents.mockResolvedValue([]);

        await controller.getEvents(mockUser, {} as any);

        const { start, end } = bounds();
        expect(start.toISOString()).toBe('2026-09-01T00:00:00.000Z');
        expect(end.toISOString()).toBe('2026-09-30T00:00:00.000Z');
        // The predicate the service actually runs, spelled out: a single-day
        // event on the 1st must satisfy end_date >= start AND start_date <= end.
        const firstOfMonth = new Date('2026-09-01T00:00:00.000Z');
        expect(firstOfMonth.getTime()).toBeGreaterThanOrEqual(start.getTime());
        expect(firstOfMonth.getTime()).toBeLessThanOrEqual(end.getTime());
        // …and the last day of the month, on the other bound.
        const lastOfMonth = new Date('2026-09-30T00:00:00.000Z');
        expect(lastOfMonth.getTime()).toBeLessThanOrEqual(end.getTime());
      });

      it('REGRESSION: the month comes from the TENANT zone, not the server instant', async () => {
        // 21:30 UTC on 31 Aug is already 00:30 on 1 Sep in Nairobi (UTC+3), so
        // the tenant's current month is SEPTEMBER. Anchoring on the server
        // instant would have returned August and hidden the whole new month.
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-08-31T21:30:00.000Z'));
        mockCalendarService.getEvents.mockResolvedValue([]);

        await controller.getEvents(mockUser, {} as any);

        const { start, end } = bounds();
        expect(start.toISOString()).toBe('2026-09-01T00:00:00.000Z');
        expect(end.toISOString()).toBe('2026-09-30T00:00:00.000Z');
      });

      it('ends a 31-day month on the 31st, never spilling into the next month', async () => {
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-01-31T12:00:00.000Z'));
        mockCalendarService.getEvents.mockResolvedValue([]);

        await controller.getEvents(mockUser, {} as any);

        const { start, end } = bounds();
        expect(start.toISOString()).toBe('2026-01-01T00:00:00.000Z');
        expect(end.toISOString()).toBe('2026-01-31T00:00:00.000Z');
      });

      it('REGRESSION: a one-sided window defaults the other bound to the tenant DAY, not the instant', async () => {
        // The partial-parameter path had the identical off-by-one: `?endDate=`
        // alone set start = new Date() (the instant), excluding everything
        // ending today. Same clause, same fix.
        jest
          .useFakeTimers()
          .setSystemTime(new Date('2026-09-21T09:15:00.000Z'));
        mockCalendarService.getEvents.mockResolvedValue([]);

        await controller.getEvents(mockUser, {
          endDate: '2026-09-30',
        } as any);

        const { start, end } = bounds();
        expect(start.toISOString()).toBe('2026-09-21T00:00:00.000Z');
        expect(end.toISOString()).toBe('2026-09-30T00:00:00.000Z');
      });

      it('truncates a client-supplied bound to its calendar day', async () => {
        mockCalendarService.getEvents.mockResolvedValue([]);

        await controller.getEvents(mockUser, {
          startDate: '2026-04-01T23:45:00.000Z',
          endDate: '2026-04-30',
        } as any);

        const { start, end } = bounds();
        expect(start.toISOString()).toBe('2026-04-01T00:00:00.000Z');
        expect(end.toISOString()).toBe('2026-04-30T00:00:00.000Z');
      });
    });
  });

  // ========== getUpcomingEvents ==========

  describe('getUpcomingEvents', () => {
    it('should fetch upcoming events with limit', async () => {
      mockCalendarService.getUpcomingEvents.mockResolvedValue([]);
      await controller.getUpcomingEvents(mockUser, { limit: 5 } as any);
      expect(mockCalendarService.getUpcomingEvents).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        5,
      );
    });
  });

  // ========== getEventById ==========

  describe('getEventById', () => {
    it('should return the event when found', async () => {
      const event = { id: 'evt-1', title: 'Sports Day', tenantId: 'tenant-1' };
      mockCalendarService.getEventById.mockResolvedValue(event);
      const result = await controller.getEventById(mockRequest as any, 'evt-1');
      expect(mockCalendarService.getEventById).toHaveBeenCalledWith(
        'evt-1',
        'tenant-1',
        mockRequest.organizationScope,
      );
      expect(result).toBe(event);
    });

    it('should throw NotFoundException when the event does not exist', async () => {
      mockCalendarService.getEventById.mockResolvedValue(null);
      await expect(
        controller.getEventById(mockRequest as any, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
