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
  };

  const mockUser = { sub: 'user-1' };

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
      const result = await controller.getEventById(mockUser, 'evt-1');
      expect(mockCalendarService.getEventById).toHaveBeenCalledWith(
        'evt-1',
        'tenant-1',
      );
      expect(result).toBe(event);
    });

    it('should throw NotFoundException when the event does not exist', async () => {
      mockCalendarService.getEventById.mockResolvedValue(null);
      await expect(
        controller.getEventById(mockUser, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
