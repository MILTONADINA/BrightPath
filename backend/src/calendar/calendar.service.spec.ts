import { Test, TestingModule } from '@nestjs/testing';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CalendarService', () => {
  let service: CalendarService;

  const mockPrismaService = {
    calendar_events: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getEvents', () => {
    it('should return events within date range', async () => {
      const mockEvents = [
        {
          id: '1',
          title: 'Event 1',
          tenant_id: 'tenant-1',
          start_date: new Date('2025-01-15'),
          end_date: new Date('2025-01-16'),
          event_type: 'meeting',
          description: null,
          location: null,
          is_recurring: false,
          recurrence_pattern: null,
          created_by: 'user-1',
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: '2',
          title: 'Event 2',
          tenant_id: 'tenant-1',
          start_date: new Date('2025-01-20'),
          end_date: new Date('2025-01-21'),
          event_type: 'holiday',
          description: null,
          location: null,
          is_recurring: false,
          recurrence_pattern: null,
          created_by: 'user-1',
          created_at: new Date(),
          updated_at: new Date(),
        },
      ];

      mockPrismaService.calendar_events.findMany.mockResolvedValue(mockEvents);

      const result = await service.getEvents(
        'tenant-1',
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(result).toHaveLength(2);
      expect(mockPrismaService.calendar_events.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          start_date: { gte: new Date('2025-01-01') },
          end_date: { lte: new Date('2025-01-31') },
        },
        orderBy: { start_date: 'asc' },
        take: 200,
      });
    });
  });

  describe('exportToICal', () => {
    it('should generate valid iCal format', async () => {
      const events = [
        {
          id: '1',
          tenantId: 'tenant-1',
          title: 'Test Event',
          startDate: new Date('2025-01-15T10:00:00'),
          endDate: new Date('2025-01-15T12:00:00'),
          type: 'meeting' as const,
        },
      ];

      const ical = await service.exportToICal(events);

      expect(ical).toContain('BEGIN:VCALENDAR');
      expect(ical).toContain('END:VCALENDAR');
      expect(ical).toContain('Test Event');
    });
  });
});
