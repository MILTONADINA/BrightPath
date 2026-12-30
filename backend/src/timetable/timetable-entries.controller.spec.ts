import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { requestFixture } from '../../test/request-fixture';
import { CheckConflictDto } from './dto/timetable.dto';
import { CheckSlotConflictsDto } from './dto/timetable.dto';
import { AvailableSlotsQueryDto } from './dto/timetable.dto';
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

  // ========== MISSING IDENTITY: FAIL CLOSED ==========

  // Every route reads tenant and actor from the verified JWT. A request without
  // them is refused before the service runs (Prisma is service_role: a
  // tenantless call would be an unscoped query).
  const ID = '00000000-0000-0000-0000-000000000001';
  /** Every service method a route may reach, as a fresh spy. */
  beforeEach(() => {
    for (const m of [
      'checkConflicts',
      'getAvailableSlots',
      'getClassSchedule',
      'getTeacherSchedule',
    ]) {
      Object.assign(controller['timetableService'], { [m]: jest.fn() });
    }
  });
  type IdentityRoute = [
    name: string,
    owner: () => object,
    method: string,
    call: (r: Request) => unknown,
    refusal: new (...args: never[]) => Error,
  ];
  const identityRoutes = (): IdentityRoute[] => [
    [
      'getTeacherSchedule',
      () => controller['timetableService'],
      'getTeacherSchedule',
      (r) => controller.getTeacherSchedule(ID, r),
      ForbiddenException,
    ],
    [
      'getClassSchedule',
      () => controller['timetableService'],
      'getClassSchedule',
      (r) => controller.getClassSchedule(ID, r),
      ForbiddenException,
    ],
    [
      'checkConflict',
      () => controller['timetableService'],
      'checkConflicts',
      (r) => controller.checkConflict(new CheckConflictDto(), r),
      ForbiddenException,
    ],
    [
      'checkSlotConflicts',
      () => controller['timetableService'],
      'checkConflicts',
      (r) => controller.checkSlotConflicts(new CheckSlotConflictsDto(), r),
      ForbiddenException,
    ],
    [
      'getAvailableSlots',
      () => controller['timetableService'],
      'getAvailableSlots',
      (r) => controller.getAvailableSlots(new AvailableSlotsQueryDto(), r),
      ForbiddenException,
    ],
  ];
  const CLAIMLESS: [string, () => Request][] = [
    ['user absent', () => requestFixture()],
    ['user empty', () => requestFixture({ user: {} })],
    [
      'falsy tenant/sub',
      () => requestFixture({ user: { sub: '', tenant_id: '' } }),
    ],
  ];

  describe.each(CLAIMLESS)('request with %s', (_shape, build) => {
    it.each(identityRoutes().map((route) => [route[0], route] as const))(
      '%s is refused and never reaches the service',
      async (_name, [, owner, method, call, refusal]) => {
        jest.clearAllMocks();
        await expect(
          Promise.resolve().then(() => call(build())),
        ).rejects.toThrow(refusal);
        expect(Reflect.get(owner(), method)).not.toHaveBeenCalled();
      },
    );
  });

  it.each(
    identityRoutes()
      .filter((route) =>
        [
          'getTeacherSchedule',
          'getClassSchedule',
          'checkConflict',
          'checkSlotConflicts',
          'getAvailableSlots',
        ].includes(route[0]),
      )
      .map((route) => [route[0], route] as const),
  )(
    '%s is refused with 401 when the tenant is present but the actor is not',
    async (_name, [, owner, method, call]) => {
      jest.clearAllMocks();
      const r = requestFixture({ user: { tenant_id: 'tenant-1', sub: '' } });
      await expect(Promise.resolve().then(() => call(r))).rejects.toThrow(
        UnauthorizedException,
      );
      expect(Reflect.get(owner(), method)).not.toHaveBeenCalled();
    },
  );
});
