import { Test, TestingModule } from '@nestjs/testing';
import { CalendarService } from './calendar.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('CalendarService', () => {
  let service: CalendarService;

  const mockSupabaseClient = {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    single: jest.fn(),
  };

  const mockSupabaseService = {
    getClient: jest.fn().mockReturnValue(mockSupabaseClient),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarService,
        {
          provide: SupabaseService,
          useValue: mockSupabaseService,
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
          start_date: '2025-01-15',
          end_date: '2025-01-16',
          event_type: 'meeting',
        },
        {
          id: '2',
          title: 'Event 2',
          tenant_id: 'tenant-1',
          start_date: '2025-01-20',
          end_date: '2025-01-21',
          event_type: 'holiday',
        },
      ];

      mockSupabaseClient.order.mockResolvedValue({
        data: mockEvents,
        error: null,
      });

      const result = await service.getEvents(
        'tenant-1',
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );

      expect(result).toHaveLength(2);
      expect(mockSupabaseService.getClient).toHaveBeenCalled();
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
