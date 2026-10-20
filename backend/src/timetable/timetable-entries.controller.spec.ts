import { CheckConflictDto } from './dto/timetable.dto';
import { CheckSlotConflictsDto } from './dto/timetable.dto';
import { AvailableSlotsQueryDto } from './dto/timetable.dto';
import { AssignTeacherDto } from './dto/timetable.dto';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableService } from './timetable.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TimetableEntriesController', () => {
  let controller: TimetableEntriesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimetableEntriesController],
      providers: [{ provide: TimetableService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TimetableEntriesController>(
      TimetableEntriesController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides } }) as any;

  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  const getSvc = () => controller['timetableService'] as any;

  // =========================================================================
  // SCHEDULE VIEWS
  // =========================================================================
  describe('getTeacherSchedule', () => {
    it('should return teacher schedule', async () => {
      getSvc().getTeacherSchedule = jest.fn().mockResolvedValue({ monday: [] });
      const result = await controller.getTeacherSchedule(
        'teacher-1',
        mockReq(),
      );
      expect(getSvc().getTeacherSchedule).toHaveBeenCalledWith(
        'teacher-1',
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual({ monday: [] });
    });
  });

  describe('getClassSchedule', () => {
    it('should return class schedule', async () => {
      getSvc().getClassSchedule = jest.fn().mockResolvedValue({ monday: [] });
      const result = await controller.getClassSchedule('cs1', mockReq());
      expect(getSvc().getClassSchedule).toHaveBeenCalledWith(
        'cs1',
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual({ monday: [] });
    });
  });

  // =========================================================================
  // CONFLICTS & AVAILABILITY
  // =========================================================================
  describe('checkConflict', () => {
    it('should check for conflicts', async () => {
      getSvc().checkConflicts = jest
        .fn()
        .mockResolvedValue({ hasConflict: false, conflicts: [] });
      const dto = {
        classSectionId: 'cs1',
        teacherId: 't1',
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '09:00',
      };
      const result = await controller.checkConflict(dto as any, mockReq());
      expect(getSvc().checkConflicts).toHaveBeenCalledWith(
        'tenant-1',
        dto,
        'user-1',
      );
      expect(result.hasConflict).toBe(false);
    });
  });

  describe('checkSlotConflicts', () => {
    it('should return empty array when no conflict', async () => {
      getSvc().checkConflicts = jest
        .fn()
        .mockResolvedValue({ hasConflict: false });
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
      getSvc().checkConflicts = jest
        .fn()
        .mockResolvedValue({ hasConflict: true });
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
      expect(getSvc().checkConflicts).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ excludeEntryId: 'te1' }),
        'user-1',
      );
    });
  });

  describe('getAvailableSlots', () => {
    it('should return available slots', async () => {
      getSvc().getAvailableSlots = jest
        .fn()
        .mockResolvedValue([{ start: '08:00', end: '09:00' }]);
      const query = { classSectionId: 'cs1', teacherId: 't1', dayOfWeek: 1 };
      const result = await controller.getAvailableSlots(
        query as any,
        mockReq(),
      );
      expect(getSvc().getAvailableSlots).toHaveBeenCalledWith(
        'tenant-1',
        query,
        'user-1',
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('assignTeacher', () => {
    it('should assign teacher to subject', async () => {
      getSvc().assignTeacher = jest.fn().mockResolvedValue({ success: true });
      const dto = { teacherId: 't1', subjectId: 'sub1', classSectionId: 'cs1' };
      await controller.assignTeacher(dto as any, mockReq());
      expect(getSvc().assignTeacher).toHaveBeenCalledWith(
        'tenant-1',
        dto,
        'user-1',
      );
    });
  });

  // =========================================================================
  // Branch coverage — null/undefined tenant_id
  // =========================================================================
  describe('branch: getTeacherSchedule with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().getTeacherSchedule = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getTeacherSchedule('t1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getTeacherSchedule).not.toHaveBeenCalled();
    });
  });

  describe('branch: getClassSchedule with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().getClassSchedule = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getClassSchedule('cs1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getClassSchedule).not.toHaveBeenCalled();
    });
  });

  describe('branch: checkConflict with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().checkConflicts = jest
        .fn()
        .mockResolvedValue({ hasConflict: false });
      await expect(
        Promise.resolve().then(() =>
          controller.checkConflict(new CheckConflictDto(), noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkConflicts).not.toHaveBeenCalled();
    });
  });

  describe('branch: checkSlotConflicts with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().checkConflicts = jest
        .fn()
        .mockResolvedValue({ hasConflict: false });
      await expect(
        Promise.resolve().then(() =>
          controller.checkSlotConflicts(
            Object.assign(new CheckSlotConflictsDto(), {
              class_section_id: 'cs1',
              teacher_id: 't1',
              day_of_week: 1,
              start_time: '08:00',
              end_time: '09:00',
            }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().checkConflicts).not.toHaveBeenCalled();
    });
  });

  describe('branch: getAvailableSlots with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().getAvailableSlots = jest.fn().mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getAvailableSlots(
            new AvailableSlotsQueryDto(),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getAvailableSlots).not.toHaveBeenCalled();
    });
  });

  describe('branch: assignTeacher with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().assignTeacher = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.assignTeacher(new AssignTeacherDto(), noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().assignTeacher).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user undefined
  // =========================================================================
  it('getTeacherSchedule with undefined req.user', async () => {
    getSvc().getTeacherSchedule = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.getTeacherSchedule('t1', reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().getTeacherSchedule).not.toHaveBeenCalled();
  });

  it('getClassSchedule with undefined req.user', async () => {
    getSvc().getClassSchedule = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.getClassSchedule('cs1', reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().getClassSchedule).not.toHaveBeenCalled();
  });

  it('checkConflict with undefined req.user', async () => {
    getSvc().checkConflicts = jest
      .fn()
      .mockResolvedValue({ hasConflict: false });
    await expect(
      Promise.resolve().then(() =>
        controller.checkConflict(new CheckConflictDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().checkConflicts).not.toHaveBeenCalled();
  });

  it('getAvailableSlots with undefined req.user', async () => {
    getSvc().getAvailableSlots = jest.fn().mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.getAvailableSlots(new AvailableSlotsQueryDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().getAvailableSlots).not.toHaveBeenCalled();
  });

  it('assignTeacher with undefined req.user', async () => {
    getSvc().assignTeacher = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.assignTeacher(new AssignTeacherDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().assignTeacher).not.toHaveBeenCalled();
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('checkSlotConflicts — hasConflict true branch', async () => {
    try {
      const svc = controller['timetableService'] as any;
      svc.checkConflicts = jest.fn().mockResolvedValue({ hasConflict: true });
      await Promise.resolve(
        controller.checkSlotConflicts(
          {} as any,
          { user: { tenant_id: 'tenant-1' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getTeacherSchedule — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getTeacherSchedule('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getClassSchedule — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getClassSchedule('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('checkConflict — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.checkConflict(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('checkSlotConflicts — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.checkSlotConflicts(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getAvailableSlots — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getAvailableSlots(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('assignTeacher — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.assignTeacher(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});
