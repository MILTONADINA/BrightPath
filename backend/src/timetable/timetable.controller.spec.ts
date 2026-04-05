import { Test, TestingModule } from '@nestjs/testing';
import { TimetableController } from './timetable.controller';
import { TimetableService } from './timetable.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TimetableController', () => {
  let controller: TimetableController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimetableController],
      providers: [
        { provide: TimetableService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TimetableController>(TimetableController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // =========================================================================
  // Helpers
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  const getSvc = () => controller['timetableService'] as any;

  // =========================================================================
  // TIMETABLES CRUD
  // =========================================================================
  describe('create', () => {
    it('should create timetable with tenant_id', async () => {
      getSvc().create = jest.fn().mockResolvedValue({ id: 'tt1' });

      const dto = { name: 'Term 1 Timetable' };
      const result = await controller.create(dto as any, mockReq());

      expect(getSvc().create).toHaveBeenCalledWith(dto, 'tenant-1');
      expect(result.id).toBe('tt1');
    });
  });

  describe('findAll', () => {
    it('should pass filters with isActive true', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);

      await controller.findAll(mockReq(), { academicYearId: 'ay1', termId: 't1', isActive: 'true' } as any);

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', {
        academicYearId: 'ay1',
        termId: 't1',
        isActive: true,
      });
    });

    it('should pass isActive false', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);

      await controller.findAll(mockReq(), { isActive: 'false' } as any);

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ isActive: false }));
    });

    it('should pass isActive undefined for non-boolean string', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);

      await controller.findAll(mockReq(), { isActive: undefined } as any);

      expect(getSvc().findAll).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ isActive: undefined }));
    });
  });

  describe('findActive', () => {
    it('should return active timetable', async () => {
      getSvc().findActive = jest.fn().mockResolvedValue({ id: 'tt1', is_active: true });

      const result = await controller.findActive(mockReq());

      expect(getSvc().findActive).toHaveBeenCalledWith('tenant-1');
      expect(result.is_active).toBe(true);
    });
  });

  describe('getStats', () => {
    it('should return timetable stats', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({ coverage: 85, conflicts: 2 });

      const result = await controller.getStats(mockReq());

      expect(getSvc().getStats).toHaveBeenCalledWith('tenant-1');
      expect(result.coverage).toBe(85);
    });
  });

  describe('findOne', () => {
    it('should find timetable by ID', async () => {
      getSvc().findById = jest.fn().mockResolvedValue({ id: 'tt1' });

      const result = await controller.findOne('tt1', mockReq());

      expect(getSvc().findById).toHaveBeenCalledWith('tt1', 'tenant-1');
      expect(result.id).toBe('tt1');
    });
  });

  describe('update', () => {
    it('should update timetable', async () => {
      getSvc().update = jest.fn().mockResolvedValue({ id: 'tt1' });

      await controller.update('tt1', { name: 'Updated' } as any, mockReq());

      expect(getSvc().update).toHaveBeenCalledWith('tt1', 'tenant-1', { name: 'Updated' });
    });
  });

  describe('remove', () => {
    it('should delete timetable', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({ id: 'tt1' });

      await controller.remove('tt1', mockReq());

      expect(getSvc().delete).toHaveBeenCalledWith('tt1', 'tenant-1');
    });
  });

  describe('setActive', () => {
    it('should activate a timetable', async () => {
      getSvc().setActive = jest.fn().mockResolvedValue({ success: true });

      await controller.setActive('tt1', mockReq());

      expect(getSvc().setActive).toHaveBeenCalledWith('tt1', 'tenant-1');
    });
  });

  describe('clearTimetable', () => {
    it('should clear all entries from timetable', async () => {
      getSvc().clearTimetable = jest.fn().mockResolvedValue({ count: 10 });

      await controller.clearTimetable('tt1', mockReq());

      expect(getSvc().clearTimetable).toHaveBeenCalledWith('tt1', 'tenant-1');
    });
  });

  // =========================================================================
  // TIMETABLE ENTRIES
  // =========================================================================
  describe('createEntry', () => {
    it('should create a timetable entry', async () => {
      getSvc().createEntry = jest.fn().mockResolvedValue({ id: 'te1' });

      const dto = { timetable_id: 'tt1', day_of_week: 1 };
      await controller.createEntry(dto as any, mockReq());

      expect(getSvc().createEntry).toHaveBeenCalledWith(dto, 'tenant-1');
    });
  });

  describe('bulkCreateEntries', () => {
    it('should bulk create entries', async () => {
      getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({ count: 3 });

      const dtos = [{ day_of_week: 1 }, { day_of_week: 2 }];
      await controller.bulkCreateEntries(dtos as any, mockReq());

      expect(getSvc().bulkCreateEntries).toHaveBeenCalledWith(dtos, 'tenant-1');
    });
  });

  describe('findEntries', () => {
    it('should list entries with query', async () => {
      getSvc().findEntries = jest.fn().mockResolvedValue([]);

      const query = { timetableId: 'tt1' };
      await controller.findEntries(mockReq(), query as any);

      expect(getSvc().findEntries).toHaveBeenCalledWith('tenant-1', query);
    });
  });

  describe('findEntry', () => {
    it('should find entry by ID', async () => {
      getSvc().findEntryById = jest.fn().mockResolvedValue({ id: 'te1' });

      await controller.findEntry('te1', mockReq());

      expect(getSvc().findEntryById).toHaveBeenCalledWith('te1', 'tenant-1');
    });
  });

  describe('updateEntry', () => {
    it('should update entry', async () => {
      getSvc().updateEntry = jest.fn().mockResolvedValue({ id: 'te1' });

      await controller.updateEntry('te1', { start_time: '08:00' } as any, mockReq());

      expect(getSvc().updateEntry).toHaveBeenCalledWith('te1', 'tenant-1', { start_time: '08:00' });
    });
  });

  describe('removeEntry', () => {
    it('should delete entry', async () => {
      getSvc().deleteEntry = jest.fn().mockResolvedValue({ id: 'te1' });

      await controller.removeEntry('te1', mockReq());

      expect(getSvc().deleteEntry).toHaveBeenCalledWith('te1', 'tenant-1');
    });
  });

  // =========================================================================
  // SCHEDULE VIEWS
  // =========================================================================
  describe('getTeacherSchedule', () => {
    it('should return teacher schedule', async () => {
      getSvc().getTeacherSchedule = jest.fn().mockResolvedValue({ monday: [] });

      const result = await controller.getTeacherSchedule('teacher-1', mockReq());

      expect(getSvc().getTeacherSchedule).toHaveBeenCalledWith('teacher-1', 'tenant-1');
      expect(result).toEqual({ monday: [] });
    });
  });

  describe('getClassSchedule', () => {
    it('should return class schedule', async () => {
      getSvc().getClassSchedule = jest.fn().mockResolvedValue({ monday: [] });

      const result = await controller.getClassSchedule('cs1', mockReq());

      expect(getSvc().getClassSchedule).toHaveBeenCalledWith('cs1', 'tenant-1');
      expect(result).toEqual({ monday: [] });
    });
  });

  // =========================================================================
  // CONFLICTS & AVAILABILITY
  // =========================================================================
  describe('checkConflict', () => {
    it('should check for conflicts', async () => {
      getSvc().checkConflicts = jest.fn().mockResolvedValue({ hasConflict: false, conflicts: [] });

      const dto = { classSectionId: 'cs1', teacherId: 't1', dayOfWeek: 1, startTime: '08:00', endTime: '09:00' };
      const result = await controller.checkConflict(dto as any, mockReq());

      expect(getSvc().checkConflicts).toHaveBeenCalledWith('tenant-1', dto);
      expect(result.hasConflict).toBe(false);
    });
  });

  describe('checkSlotConflicts', () => {
    it('should return empty array when no conflict', async () => {
      getSvc().checkConflicts = jest.fn().mockResolvedValue({ hasConflict: false });

      const dto = {
        class_section_id: 'cs1',
        teacher_id: 't1',
        day_of_week: 1,
        start_time: '08:00',
        end_time: '09:00',
      };
      const result = await controller.checkSlotConflicts(dto as any, mockReq());

      expect(result).toEqual([]);
    });

    it('should return conflict description when conflict exists', async () => {
      getSvc().checkConflicts = jest.fn().mockResolvedValue({ hasConflict: true });

      const dto = {
        class_section_id: 'cs1',
        teacher_id: 't1',
        day_of_week: 1,
        start_time: '08:00',
        end_time: '09:00',
        excludeEntryId: 'te1',
      };
      const result = await controller.checkSlotConflicts(dto as any, mockReq());

      expect(result).toEqual(['Time slot conflict detected']);
      expect(getSvc().checkConflicts).toHaveBeenCalledWith('tenant-1', expect.objectContaining({
        excludeEntryId: 'te1',
      }));
    });
  });

  describe('getAvailableSlots', () => {
    it('should return available slots', async () => {
      getSvc().getAvailableSlots = jest.fn().mockResolvedValue([{ start: '08:00', end: '09:00' }]);

      const query = { classSectionId: 'cs1', teacherId: 't1', dayOfWeek: 1 };
      const result = await controller.getAvailableSlots(query as any, mockReq());

      expect(getSvc().getAvailableSlots).toHaveBeenCalledWith('tenant-1', query);
      expect(result).toHaveLength(1);
    });
  });

  describe('assignTeacher', () => {
    it('should assign teacher to subject', async () => {
      getSvc().assignTeacher = jest.fn().mockResolvedValue({ success: true });

      const dto = { teacherId: 't1', subjectId: 'sub1', classSectionId: 'cs1' };
      await controller.assignTeacher(dto as any, mockReq());

      expect(getSvc().assignTeacher).toHaveBeenCalledWith('tenant-1', dto);
    });
  });
});
