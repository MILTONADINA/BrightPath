import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TimetableService } from './timetable.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TimetableService', () => {
  let service: TimetableService;

  const mockPrismaService = {
    timetables: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    timetable_entries: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      count: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimetableService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TimetableService>(TimetableService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a timetable scoped to tenant', async () => {
      const createData = { name: 'Term 1 2025', academic_year_id: 'year-1', tenant_id: 'tenant-1' };
      const mockTimetable = { id: 'tt-1', ...createData, academic_years: {}, terms: {} };
      mockPrismaService.timetables.create.mockResolvedValue(mockTimetable);

      const result = await service.create(createData as any, 'tenant-1');

      expect(result.id).toBe('tt-1');
      expect(mockPrismaService.timetables.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });
  });

  describe('findAll', () => {
    it('should return all timetables for a tenant', async () => {
      const mockTimetables = [
        { id: 'tt-1', name: 'Term 1', tenant_id: 'tenant-1', _count: { timetable_entries: 10 } },
      ];
      mockPrismaService.timetables.findMany.mockResolvedValue(mockTimetables);

      const result = await service.findAll('tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.timetables.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('should apply isActive filter when provided', async () => {
      mockPrismaService.timetables.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', { isActive: true });

      expect(mockPrismaService.timetables.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', is_active: true },
        }),
      );
    });
  });

  describe('findById', () => {
    it('should return timetable when found in tenant', async () => {
      const mockTimetable = { id: 'tt-1', name: 'Term 1', tenant_id: 'tenant-1', timetable_entries: [] };
      mockPrismaService.timetables.findFirst.mockResolvedValue(mockTimetable);

      const result = await service.findById('tt-1', 'tenant-1');

      expect(result).toEqual(mockTimetable);
    });

    it('should throw NotFoundException when timetable not found', async () => {
      mockPrismaService.timetables.findFirst.mockResolvedValue(null);

      await expect(service.findById('nonexistent', 'tenant-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('setActive', () => {
    it('should deactivate all timetables and activate the specified one', async () => {
      mockPrismaService.timetables.updateMany.mockResolvedValue({ count: 2 });
      mockPrismaService.timetables.update.mockResolvedValue({
        id: 'tt-1',
        is_active: true,
        tenant_id: 'tenant-1',
      });

      const result = await service.setActive('tt-1', 'tenant-1');

      expect(result.is_active).toBe(true);
      expect(mockPrismaService.timetables.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_active: true },
        data: { is_active: false },
      });
      expect(mockPrismaService.timetables.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tt-1' },
          data: expect.objectContaining({ is_active: true }),
        }),
      );
    });
  });

  describe('getStats', () => {
    it('should return timetable statistics', async () => {
      mockPrismaService.timetables.count.mockResolvedValue(3);
      mockPrismaService.timetables.findFirst.mockResolvedValue({ id: 'tt-1', name: 'Term 1 2025' });
      mockPrismaService.timetable_entries.count.mockResolvedValue(45);

      const result = await service.getStats('tenant-1');

      expect(result.totalTimetables).toBe(3);
      expect(result.hasActive).toBe(true);
      expect(result.activeTimetableName).toBe('Term 1 2025');
      expect(result.totalEntries).toBe(45);
    });

    it('should reflect no active timetable when none set', async () => {
      mockPrismaService.timetables.count.mockResolvedValue(0);
      mockPrismaService.timetables.findFirst.mockResolvedValue(null);
      mockPrismaService.timetable_entries.count.mockResolvedValue(0);

      const result = await service.getStats('tenant-1');

      expect(result.hasActive).toBe(false);
      expect(result.activeTimetableName).toBeNull();
    });
  });

  describe('getAvailableSlots', () => {
    it('should return all 8 slots when no active timetable exists', async () => {
      mockPrismaService.timetables.findFirst.mockResolvedValue(null);

      const slots = await service.getAvailableSlots('tenant-1', {
        classId: 'class-1',
        teacherId: 'teacher-1',
        dayOfWeek: 'monday',
      });

      expect(slots).toHaveLength(8);
      expect(slots[0]).toEqual({ start: '08:00', end: '08:40', name: 'Period 1' });
    });

    it('should filter out booked slots', async () => {
      mockPrismaService.timetables.findFirst.mockResolvedValue({ id: 'tt-1', is_active: true });
      // Periods 1 and 3 are booked
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { period_number: 1, start_time: '08:00', end_time: '08:40' },
        { period_number: 3, start_time: '09:20', end_time: '10:00' },
      ]);

      const slots = await service.getAvailableSlots('tenant-1', {
        classId: 'class-1',
        teacherId: 'teacher-1',
        dayOfWeek: 'monday',
      });

      expect(slots).toHaveLength(6);
      expect(slots.find((s: { name: string }) => s.name === 'Period 1')).toBeUndefined();
      expect(slots.find((s: { name: string }) => s.name === 'Period 3')).toBeUndefined();
    });
  });

  describe('clearTimetable', () => {
    it('should delete all entries for a given timetable', async () => {
      mockPrismaService.timetable_entries.deleteMany.mockResolvedValue({ count: 10 });

      const result = await service.clearTimetable('tt-1', 'tenant-1');

      expect(result.count).toBe(10);
      expect(mockPrismaService.timetable_entries.deleteMany).toHaveBeenCalledWith({
        where: { timetable_id: 'tt-1', tenant_id: 'tenant-1' },
      });
    });
  });

  describe('getTeacherSchedule', () => {
    it('should return empty array when no active timetable exists', async () => {
      mockPrismaService.timetables.findFirst.mockResolvedValue(null);

      const result = await service.getTeacherSchedule('teacher-1', 'tenant-1');

      expect(result).toEqual([]);
    });

    it('should return teacher schedule from active timetable', async () => {
      mockPrismaService.timetables.findFirst.mockResolvedValue({ id: 'tt-1', is_active: true });
      mockPrismaService.timetable_entries.findMany.mockResolvedValue([
        { id: 'entry-1', teacher_id: 'teacher-1', day_of_week: 'monday' },
      ]);

      const result = await service.getTeacherSchedule('teacher-1', 'tenant-1');

      expect(result).toHaveLength(1);
    });
  });
});
