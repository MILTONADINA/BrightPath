import { Test, TestingModule } from '@nestjs/testing';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CalendarController', () => {
  let controller: CalendarController;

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
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CalendarController],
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

    controller = module.get<CalendarController>(CalendarController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.getEvents).toBeDefined();
    expect(controller.getUpcomingEvents).toBeDefined();
    expect(controller.exportToICal).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createEvent).toBeDefined();
    expect(controller.createAcademicYearCalendar).toBeDefined();
    expect(controller.checkConflicts).toBeDefined();
  });

  it('should have PUT methods', () => {
    expect(controller.updateEvent).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteEvent).toBeDefined();
  });
});
