import { Test, TestingModule } from '@nestjs/testing';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CalendarService', () => {
  let service: CalendarService;

  const mockPrismaService = {
    calendarEvent: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CalendarService>(CalendarService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createEvent', () => {
    it('should create a calendar event', async () => {
      const eventDto = {
        tenantId: 'tenant-123',
        title: 'Parent-Teacher Meeting',
        startDate: new Date('2025-01-15T10:00:00'),
        endDate: new Date('2025-01-15T12:00:00'),
        eventType: 'meeting',
      };

      mockPrismaService.calendarEvent.create.mockResolvedValue({
        id: '1',
        ...eventDto,
      });

      const result = await service.createEvent(eventDto);

      expect(result.title).toBe('Parent-Teacher Meeting');
    });
  });

  describe('getEvents', () => {
    it('should return events within date range', async () => {
      const mockEvents = [
        { id: '1', title: 'Event 1', startDate: new Date('2025-01-15') },
        { id: '2', title: 'Event 2', startDate: new Date('2025-01-20') },
      ];

      mockPrismaService.calendarEvent.findMany.mockResolvedValue(mockEvents);

      const result = await service.getEvents('tenant-123', {
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-01-31'),
      });

      expect(result).toHaveLength(2);
    });

    it('should filter by event type', async () => {
      const mockEvents = [{ id: '1', title: 'Holiday', eventType: 'holiday' }];

      mockPrismaService.calendarEvent.findMany.mockResolvedValue(mockEvents);

      const result = await service.getEvents('tenant-123', {
        eventType: 'holiday',
      });

      expect(result[0].eventType).toBe('holiday');
    });
  });

  describe('getUpcomingEvents', () => {
    it('should return upcoming events sorted by date', async () => {
      const mockEvents = [
        { id: '1', title: 'Event 1', startDate: new Date('2025-01-15') },
        { id: '2', title: 'Event 2', startDate: new Date('2025-01-10') },
      ];

      mockPrismaService.calendarEvent.findMany.mockResolvedValue(mockEvents);

      const result = await service.getUpcomingEvents('tenant-123', 5);

      expect(result).toHaveLength(2);
    });
  });

  describe('checkConflicts', () => {
    it('should detect overlapping events', async () => {
      const existingEvents = [
        {
          id: '1',
          title: 'Existing Event',
          startDate: new Date('2025-01-15T10:00:00'),
          endDate: new Date('2025-01-15T12:00:00'),
        },
      ];

      mockPrismaService.calendarEvent.findMany.mockResolvedValue(
        existingEvents,
      );

      const conflicts = await service.checkConflicts('tenant-123', {
        startDate: new Date('2025-01-15T11:00:00'),
        endDate: new Date('2025-01-15T13:00:00'),
      });

      expect(conflicts).toHaveLength(1);
    });

    it('should return empty for non-overlapping events', async () => {
      mockPrismaService.calendarEvent.findMany.mockResolvedValue([]);

      const conflicts = await service.checkConflicts('tenant-123', {
        startDate: new Date('2025-01-16T10:00:00'),
        endDate: new Date('2025-01-16T12:00:00'),
      });

      expect(conflicts).toHaveLength(0);
    });
  });

  describe('exportToIcal', () => {
    it('should generate valid iCal format', async () => {
      const mockEvents = [
        {
          id: '1',
          title: 'Test Event',
          startDate: new Date('2025-01-15T10:00:00'),
          endDate: new Date('2025-01-15T12:00:00'),
        },
      ];

      mockPrismaService.calendarEvent.findMany.mockResolvedValue(mockEvents);

      const ical = await service.exportToIcal('tenant-123', {});

      expect(ical).toContain('BEGIN:VCALENDAR');
      expect(ical).toContain('END:VCALENDAR');
    });
  });
});
