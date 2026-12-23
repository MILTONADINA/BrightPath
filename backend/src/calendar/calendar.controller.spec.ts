import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { CalendarController } from './calendar.controller';
import { CalendarToolsController } from './calendar-tools.controller';
import { CalendarEventsReadController } from './calendar-events-read.controller';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { CreateCalendarEventDto } from './dto/calendar.dto';

describe('CalendarController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: CalendarController &
    CalendarToolsController &
    CalendarEventsReadController;
  let baseController: CalendarController;

  const mockCalendarService = {
    createEvent: jest.fn(),
    getEvents: jest.fn(),
    getUpcomingEvents: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
    exportToICal: jest.fn(),
    createAcademicYearCalendar: jest.fn(),
    checkConflicts: jest.fn(),
  };

  const mockPrismaService = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    // R120-26: the default GET /calendar/events window is now the TENANT-local
    // calendar month (INV-TIME-001), so the controller resolves
    // tenants.timezone. calendar-events-read.controller.spec.ts owns the
    // boundary assertions; this mock only keeps the delegation tests running.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };

  const mockUser = { id: 'user-1', sub: 'user-1' };
  const mockRoleRequest = {
    user: mockUser,
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
  };
  const mockUpdateRequest = {
    user: mockUser,
    authorizedRoles: ['teacher'],
    organizationScope: mockRoleRequest.organizationScope,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        CalendarController,
        CalendarToolsController,
        CalendarEventsReadController,
      ],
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

    const _baseCtrl = module.get<CalendarController>(CalendarController);
    baseController = _baseCtrl;
    const _toolsCtrl = module.get<CalendarToolsController>(
      CalendarToolsController,
    );
    const _readCtrl = module.get<CalendarEventsReadController>(
      CalendarEventsReadController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _toolsCtrl,
      _readCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _toolsCtrl, _readCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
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

  // ========== EVENTS ==========

  describe('createEvent', () => {
    it('should create a calendar event', async () => {
      const dto = {
        title: 'Parent Meeting',
        description: 'Annual meeting',
        startDate: '2026-04-10T09:00:00Z',
        endDate: '2026-04-10T11:00:00Z',
        type: 'event',
        location: 'Hall A',
        metadata: {},
      };
      mockCalendarService.createEvent.mockResolvedValue({ id: 'ev-1', ...dto });
      const result = await controller.createEvent(dto as any, mockUser);
      expect(result).toHaveProperty('id', 'ev-1');
      expect(mockCalendarService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Parent Meeting',
          tenantId: 'tenant-1',
        }),
        'user-1',
      );
    });

    it('should default type to event when not provided', async () => {
      const dto = {
        title: 'Test',
        startDate: '2026-04-10T09:00:00Z',
        endDate: '2026-04-10T11:00:00Z',
      };
      mockCalendarService.createEvent.mockResolvedValue({ id: 'ev-2' });
      await controller.createEvent(dto as any, mockUser);
      expect(mockCalendarService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'event' }),
        'user-1',
      );
    });

    it('should include created_by in metadata', async () => {
      const dto = {
        title: 'Test',
        startDate: '2026-04-10T09:00:00Z',
        endDate: '2026-04-10T11:00:00Z',
        metadata: { custom: true },
      };
      mockCalendarService.createEvent.mockResolvedValue({ id: 'ev-3' });
      await controller.createEvent(dto as any, mockUser);
      expect(mockCalendarService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            created_by: 'user-1',
            custom: true,
          }),
        }),
        'user-1',
      );
    });

    it('preserves the tenant day of offset-bearing @db.Date inputs', async () => {
      mockCalendarService.createEvent.mockResolvedValue({ id: 'ev-day' });
      await controller.createEvent(
        {
          title: 'Nairobi day',
          startDate: '2026-08-15T00:00:00+03:00',
          endDate: '2026-08-15T23:00:00+03:00',
        } as any,
        mockUser,
      );
      const event = mockCalendarService.createEvent.mock.calls[0][0];
      expect(event.startDate.toISOString()).toBe('2026-08-15T00:00:00.000Z');
      expect(event.endDate.toISOString()).toBe('2026-08-15T00:00:00.000Z');
    });
  });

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
  });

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

  describe('updateEvent', () => {
    it('should update a calendar event', async () => {
      mockCalendarService.updateEvent.mockResolvedValue({
        id: 'ev-1',
        title: 'Updated',
      });
      const result = await controller.updateEvent(
        'ev-1',
        { title: 'Updated' } as any,
        mockUpdateRequest as any,
      );
      expect(result).toEqual({ id: 'ev-1', title: 'Updated' });
      expect(mockCalendarService.updateEvent).toHaveBeenCalledWith(
        'ev-1',
        'tenant-1',
        expect.any(Object),
        {
          userId: 'user-1',
          roles: ['teacher'],
          organizationScope: mockRoleRequest.organizationScope,
        },
      );
    });

    it('should coerce string start/end dates into Date objects for the service', async () => {
      mockCalendarService.updateEvent.mockResolvedValue({ id: 'ev-1' });
      await controller.updateEvent(
        'ev-1',
        {
          startDate: '2026-03-25T09:00:00Z',
          endDate: '2026-03-25T10:00:00Z',
        } as any,
        mockUpdateRequest as any,
      );
      const patch = mockCalendarService.updateEvent.mock.calls[0][2];
      expect(patch.startDate).toBeInstanceOf(Date);
      expect(patch.endDate).toBeInstanceOf(Date);
      expect(patch.startDate.toISOString()).toBe('2026-03-25T00:00:00.000Z');
    });

    it('should leave an omitted date undefined (no NaN Date)', async () => {
      mockCalendarService.updateEvent.mockResolvedValue({ id: 'ev-1' });
      await controller.updateEvent(
        'ev-1',
        { title: 'Renamed' } as any,
        mockUpdateRequest as any,
      );
      const patch = mockCalendarService.updateEvent.mock.calls[0][2];
      expect(patch.startDate).toBeUndefined();
      expect(patch.endDate).toBeUndefined();
    });
  });

  describe('deleteEvent', () => {
    it('should delete a calendar event and return success', async () => {
      mockCalendarService.deleteEvent.mockResolvedValue(undefined);
      const result = await controller.deleteEvent(
        'ev-1',
        mockRoleRequest as any,
      );
      expect(result).toEqual({ success: true });
      expect(mockCalendarService.deleteEvent).toHaveBeenCalledWith(
        'ev-1',
        'tenant-1',
        mockRoleRequest.organizationScope,
      );
    });
  });

  // ========== EXPORT ==========

  describe('exportToICal', () => {
    it('should generate iCal file and set headers', async () => {
      const events = [{ id: 'ev-1' }];
      mockCalendarService.getEvents.mockResolvedValue(events);
      mockCalendarService.exportToICal.mockResolvedValue(
        'BEGIN:VCALENDAR\nEND:VCALENDAR',
      );

      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      } as any;

      const query = { startDate: '2026-04-01', endDate: '2026-04-30' };
      await controller.exportToICal(mockUser, query as any, mockRes);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'text/calendar',
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        expect.stringContaining('attachment; filename="calendar-'),
      );
      expect(mockRes.send).toHaveBeenCalledWith(
        'BEGIN:VCALENDAR\nEND:VCALENDAR',
      );
    });

    it('normalizes inclusive export bounds to tenant calendar days', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        timezone: 'Atlantic/Cape_Verde',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        timezone: 'Atlantic/Cape_Verde',
      });
      mockCalendarService.getEvents.mockResolvedValue([]);
      mockCalendarService.exportToICal.mockResolvedValue('BEGIN:VCALENDAR');
      await controller.exportToICal(
        mockRoleRequest as any,
        {
          startDate: '2026-09-01T00:00:00-01:00',
          endDate: '2026-09-30T23:00:00-01:00',
        } as any,
        { setHeader: jest.fn(), send: jest.fn() } as any,
      );
      const call = mockCalendarService.getEvents.mock.calls[0];
      expect(call[1].toISOString()).toBe('2026-09-01T00:00:00.000Z');
      expect(call[2].toISOString()).toBe('2026-09-30T00:00:00.000Z');
    });
  });

  // ========== ACADEMIC YEAR ==========

  describe('createAcademicYearCalendar', () => {
    it('should create academic year calendar with terms', async () => {
      const dto = {
        name: 'AY 2026',
        startDate: '2026-01-15',
        endDate: '2026-11-30',
        terms: [
          { name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-15' },
          { name: 'Term 2', startDate: '2026-05-01', endDate: '2026-08-15' },
        ],
      };
      mockCalendarService.createAcademicYearCalendar.mockResolvedValue({
        id: 'ay-1',
      });
      const result = await controller.createAcademicYearCalendar(
        dto as any,
        mockRoleRequest as any,
      );
      expect(result).toEqual({ id: 'ay-1' });
      expect(
        mockCalendarService.createAcademicYearCalendar,
      ).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          name: 'AY 2026',
          terms: expect.arrayContaining([
            expect.objectContaining({ name: 'Term 1' }),
          ]),
          holidays: [],
        }),
        'user-1',
      );
    });

    it('should handle empty terms array', async () => {
      const dto = {
        name: 'AY 2026',
        startDate: '2026-01-15',
        endDate: '2026-11-30',
      };
      mockCalendarService.createAcademicYearCalendar.mockResolvedValue({
        id: 'ay-2',
      });
      await controller.createAcademicYearCalendar(
        dto as any,
        mockRoleRequest as any,
      );
      expect(
        mockCalendarService.createAcademicYearCalendar,
      ).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ terms: [], holidays: [] }),
        'user-1',
      );
    });

    it('preserves each tenant calendar day in academic term inputs', async () => {
      mockCalendarService.createAcademicYearCalendar.mockResolvedValue([]);
      await controller.createAcademicYearCalendar(
        {
          name: 'AY 2026',
          startDate: '2026-01-01T00:00:00+03:00',
          endDate: '2026-12-31T00:00:00+03:00',
          terms: [
            {
              name: 'Term 1',
              startDate: '2026-01-15T00:00:00+03:00',
              endDate: '2026-04-15T00:00:00+03:00',
            },
          ],
        } as any,
        mockRoleRequest as any,
      );
      const academic =
        mockCalendarService.createAcademicYearCalendar.mock.calls[0][1];
      expect(academic.startDate.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(academic.terms[0].startDate.toISOString()).toBe(
        '2026-01-15T00:00:00.000Z',
      );
    });
  });

  // ========== CONFLICTS ==========

  describe('checkConflicts', () => {
    it('should check for scheduling conflicts', async () => {
      const dto = {
        startDate: '2026-04-10T09:00:00Z',
        endDate: '2026-04-10T11:00:00Z',
        attendees: ['user-2', 'user-3'],
      };
      mockCalendarService.checkConflicts.mockResolvedValue({ conflicts: [] });
      const result = await controller.checkConflicts(
        dto as any,
        mockRoleRequest as any,
      );
      expect(result).toEqual({ conflicts: [] });
      expect(mockCalendarService.checkConflicts).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Date),
        expect.any(Date),
        ['user-2', 'user-3'],
        'user-1',
        ['admin', 'principal', 'teacher', 'hod'],
      );
    });

    it('checks conflicts against the whole tenant calendar day', async () => {
      mockCalendarService.checkConflicts.mockResolvedValue([]);
      await controller.checkConflicts(
        {
          startDate: '2026-03-25T09:00:00+03:00',
          endDate: '2026-03-25T11:00:00+03:00',
          attendees: [],
        } as any,
        mockRoleRequest as any,
      );
      const call = mockCalendarService.checkConflicts.mock.calls[0];
      expect(call[1].toISOString()).toBe('2026-03-25T00:00:00.000Z');
      expect(call[2].toISOString()).toBe('2026-03-25T00:00:00.000Z');
    });
  });

  // createEvent takes the tenant from the subject's profile, never from the
  // token (the former block passed its arguments swapped and asserted
  // nothing; there is no user.id fallback any more).
  describe('createEvent tenant resolution', () => {
    it('refuses a subject with no tenant profile with 401 and writes nothing', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValueOnce(null);
      const dto: CreateCalendarEventDto = {
        title: 'Test Event',
        startDate: '2024-01-01',
        endDate: '2024-01-01',
      };
      await expect(
        baseController.createEvent(dto, { sub: 'u-no-tenant' }),
      ).rejects.toThrow(
        new UnauthorizedException('User not associated with a tenant'),
      );
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'u-no-tenant' },
        select: { tenant_id: true },
      });
      expect(mockCalendarService.createEvent).not.toHaveBeenCalled();
    });
  });
});
