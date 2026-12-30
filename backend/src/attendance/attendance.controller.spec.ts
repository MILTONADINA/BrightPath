import type { Request } from 'express';
import {
  authenticatedRequestFixture,
  requestFixture,
} from '../../test/request-fixture';
import type { AuthUser } from '../auth/authenticated-request.interface';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CreateAttendanceRecordDto } from './dto/create-attendance-record.dto';
import { UpdateAttendanceRecordDto } from './dto/update-attendance-record.dto';
import { UpsertAttendanceEntryDto } from './dto/upsert-attendance-entry.dto';
import { BulkMarkAttendanceDto } from './dto/bulk-mark-attendance.dto';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate as classValidate } from 'class-validator';
import {
  AttendanceTrendsQueryDto,
  AttendanceStudentRecordsQueryDto,
  AttendanceRecordsQueryDto,
  AttendanceStatsQueryDto,
  ClassStatsQueryDto,
} from './dto';
import { AttendanceController } from './attendance.controller';
import { AttendanceWriteController } from './attendance-write.controller';
import { AttendanceStatsController } from './attendance-stats.controller';
import { AttendanceSessionsController } from './attendance-sessions.controller';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('AttendanceController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: AttendanceController &
    AttendanceWriteController &
    AttendanceStatsController &
    AttendanceSessionsController;

  let typed: {
    base: AttendanceController;
    write: AttendanceWriteController;
    stats: AttendanceStatsController;
    service: AttendanceService;
  };

  const mockAttendanceService = {
    createRecord: jest.fn(),
    findRecords: jest.fn(),
    updateRecord: jest.fn(),
    getAttendanceStats: jest.fn(),
    createEntry: jest.fn(),
    findEntries: jest.fn(),
    getStudentAttendance: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        AttendanceController,
        AttendanceWriteController,
        AttendanceStatsController,
        AttendanceSessionsController,
      ],
      providers: [
        {
          provide: AttendanceService,
          useValue: mockAttendanceService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    const _baseCtrl = module.get<AttendanceController>(AttendanceController);
    const _writeCtrl = module.get<AttendanceWriteController>(
      AttendanceWriteController,
    );
    const _statsCtrl = module.get<AttendanceStatsController>(
      AttendanceStatsController,
    );
    const _sessionsCtrl = module.get<AttendanceSessionsController>(
      AttendanceSessionsController,
    );
    typed = {
      base: _baseCtrl,
      write: _writeCtrl,
      stats: _statsCtrl,
      service: module.get(AttendanceService),
    };
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _writeCtrl,
      _statsCtrl,
      _sessionsCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _writeCtrl, _statsCtrl, _sessionsCtrl]) {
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

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    tenantId: 't1',
    authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-1' }],
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-1'],
    },
  };

  describe('createRecord', () => {
    it('should delegate to service', async () => {
      mockAttendanceService.createRecord = jest
        .fn()
        .mockResolvedValue({ id: 'r1' });
      const dto: any = { class_id: 'c1', date: '2026-04-01' };
      const result = await controller.createRecord(req, dto);
      expect(mockAttendanceService.createRecord).toHaveBeenCalledWith(
        'u1',
        dto,
        req.userRoles, // object-level authz: caller roles forwarded
      );
      expect(result).toEqual({ id: 'r1' });
    });
  });

  describe('markBulkAttendance', () => {
    it('should delegate with parsed date', async () => {
      mockAttendanceService.markBulkAttendance = jest
        .fn()
        .mockResolvedValue({ count: 3 });
      const dto: any = {
        classId: 'c1',
        date: '2026-04-01',
        studentIds: ['s1', 's2'],
        status: 'present',
      };
      await controller.markBulkAttendance(req, dto);
      expect(mockAttendanceService.markBulkAttendance).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          tenantId: 't1',
          authorizedRoleRows: [
            { role: 'teacher', organization_id: 'school-1' },
          ],
          organizationScope: req.organizationScope,
        }),
        'c1',
        expect.any(Date),
        ['s1', 's2'],
        'present',
      );
    });
  });

  describe('sessions endpoints', () => {
    it('listSessions delegates with the user sub and limit', async () => {
      mockAttendanceService.listSessions = jest.fn().mockResolvedValue([]);
      await controller.listSessions(req, { limit: 50 } as any);
      expect(mockAttendanceService.listSessions).toHaveBeenCalledWith(
        'u1',
        50,
        [],
        undefined,
      );
    });

    it('listSessions defaults limit to 20', async () => {
      mockAttendanceService.listSessions = jest.fn().mockResolvedValue([]);
      await controller.listSessions(req, {} as any);
      expect(mockAttendanceService.listSessions).toHaveBeenCalledWith(
        'u1',
        20,
        [],
        undefined,
      );
    });

    it('createSession delegates section id + date from the DTO', async () => {
      mockAttendanceService.createSession = jest
        .fn()
        .mockResolvedValue({ id: 's1' });
      const dto: any = {
        class_section_id: 'sec-1',
        date: '2026-03-20',
        session_type: 'morning',
      };
      const result = await controller.createSession(req, dto);
      expect(mockAttendanceService.createSession).toHaveBeenCalledWith(
        'u1',
        'sec-1',
        '2026-03-20',
        req.userRoles,
      );
      expect(result).toEqual({ id: 's1' });
    });

    it('getWeeklySummary delegates with the user sub', async () => {
      mockAttendanceService.getWeeklySummary = jest
        .fn()
        .mockResolvedValue({ totalRecords: 0 });
      await controller.getWeeklySummary(req);
      expect(mockAttendanceService.getWeeklySummary).toHaveBeenCalledWith(
        'u1',
        [],
      );
    });
  });

  describe('findAllRecords', () => {
    it('should delegate with query params', async () => {
      mockAttendanceService.findAllRecords = jest
        .fn()
        .mockResolvedValue({ data: [] });
      await controller.findAllRecords(
        req,
        {} as any,
        { page: 1, limit: 25 } as any,
      );
      expect(mockAttendanceService.findAllRecords).toHaveBeenCalled();
    });
  });

  describe('actor refusal (401, not a TypeError/500)', () => {
    it('findAllRecords refuses a request with no user', () => {
      mockAttendanceService.findAllRecords = jest.fn();
      const noUser = authenticatedRequestFixture({});
      expect(() =>
        controller.findAllRecords(noUser, new AttendanceRecordsQueryDto()),
      ).toThrow(UnauthorizedException);
      expect(mockAttendanceService.findAllRecords).not.toHaveBeenCalled();
    });

    it('findStudentRecords refuses a request with no user', () => {
      mockAttendanceService.findStudentRecords = jest.fn();
      const noUser = authenticatedRequestFixture({});
      expect(() =>
        controller.findStudentRecords(
          noUser,
          's1',
          new AttendanceStudentRecordsQueryDto(),
        ),
      ).toThrow(UnauthorizedException);
      expect(mockAttendanceService.findStudentRecords).not.toHaveBeenCalled();
    });
  });

  describe('findStudentRecords', () => {
    it('should delegate with parsed dates from the query DTO', async () => {
      mockAttendanceService.findStudentRecords = jest
        .fn()
        .mockResolvedValue([]);
      await controller.findStudentRecords(req, 's1', {
        fromDate: '2026-03-01',
        toDate: '2026-03-31',
      } as any);
      expect(mockAttendanceService.findStudentRecords).toHaveBeenCalledWith(
        'u1',
        's1',
        expect.any(Date),
        expect.any(Date),
        1,
        25,
        [],
      );
    });

    it('should pass undefined dates when the query omits them', async () => {
      mockAttendanceService.findStudentRecords = jest
        .fn()
        .mockResolvedValue([]);
      await controller.findStudentRecords(req, 's1', {} as any);
      expect(mockAttendanceService.findStudentRecords).toHaveBeenCalledWith(
        'u1',
        's1',
        undefined,
        undefined,
        1,
        25,
        [],
      );
    });
  });

  describe('AttendanceStudentRecordsQueryDto validation', () => {
    // Mirrors the global ValidationPipe: malformed dates must 400, not 500.
    const validate = (raw: Record<string, unknown>) =>
      classValidate(plainToInstance(AttendanceStudentRecordsQueryDto, raw));

    it('accepts valid ISO dates', async () => {
      const errors = await validate({
        fromDate: '2026-03-01',
        toDate: '2026-03-31',
      });
      expect(errors).toHaveLength(0);
    });

    it('rejects a garbage fromDate (no Invalid Date reaches Prisma)', async () => {
      const errors = await validate({ fromDate: 'notadate' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('fromDate');
    });

    it('rejects a garbage toDate', async () => {
      const errors = await validate({ toDate: 'garbage' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('toDate');
    });

    it('allows both dates to be omitted', async () => {
      const errors = await validate({});
      expect(errors).toHaveLength(0);
    });
  });

  describe('findOneRecord', () => {
    it('should delegate with id and tenant', async () => {
      mockAttendanceService.findOneRecord = jest
        .fn()
        .mockResolvedValue({ id: 'r1' });
      const result = await controller.findOneRecord('r1', req);
      expect(mockAttendanceService.findOneRecord).toHaveBeenCalledWith(
        'r1',
        't1',
        'u1',
        [],
      );
      expect(result).toEqual({ id: 'r1' });
    });
  });

  describe('removeRecord', () => {
    it('should delegate delete with id and tenant', async () => {
      mockAttendanceService.removeRecord = jest
        .fn()
        .mockResolvedValue({ deleted: true });
      await controller.removeRecord('r1', req);
      expect(mockAttendanceService.removeRecord).toHaveBeenCalledWith(
        'r1',
        't1',
        'u1',
        req.userRoles,
      );
    });
  });

  describe('getStudentStats', () => {
    it('should delegate student stats', async () => {
      mockAttendanceService.getStudentStats = jest
        .fn()
        .mockResolvedValue({ present: 10 });
      await controller.getStudentStats(req, 's1', {} as any);
      expect(mockAttendanceService.getStudentStats).toHaveBeenCalled();
    });
  });

  describe('getSchoolStats', () => {
    it('should delegate school stats', async () => {
      mockAttendanceService.getSchoolStats = jest
        .fn()
        .mockResolvedValue({ total: 200 });
      await controller.getSchoolStats(req, {} as any);
      expect(mockAttendanceService.getSchoolStats).toHaveBeenCalledWith(
        'u1',
        undefined,
        req.organizationScope,
      );
    });
  });

  describe('getTrends', () => {
    it('should delegate trend computation', async () => {
      mockAttendanceService.getTrends = jest.fn().mockResolvedValue([]);
      // days arrives already coerced to a number by the ValidationPipe transform
      await controller.getTrends(req, { days: 14 } as any);
      expect(mockAttendanceService.getTrends).toHaveBeenCalledWith(
        'u1',
        14,
        req.organizationScope,
      );
    });
  });

  describe('getTeacherStats', () => {
    it('delegates when a privileged role asks for another teacher', async () => {
      mockAttendanceService.getTeacherStats = jest
        .fn()
        .mockResolvedValue({ classes: 3 });
      const organizationScope = {
        tenantWide: false,
        organizationIds: ['school-a'],
      };
      await controller.getTeacherStats(
        { ...req, userRoles: ['principal'], organizationScope } as never,
        'teacher-1',
      );
      expect(mockAttendanceService.getTeacherStats).toHaveBeenCalledWith(
        'u1',
        'teacher-1',
        organizationScope,
      );
    });

    it('delegates when a teacher asks for their OWN dashboard', async () => {
      mockAttendanceService.getTeacherStats = jest
        .fn()
        .mockResolvedValue({ classes: 3 });
      // attendance_records.marked_by holds the USER id, so self-scope compares
      // against req.user.sub rather than a staff id.
      const organizationScope = {
        tenantWide: false,
        organizationIds: ['school-a'],
      };
      await controller.getTeacherStats(
        { ...req, userRoles: ['teacher'], organizationScope } as never,
        'u1',
      );
      expect(mockAttendanceService.getTeacherStats).toHaveBeenCalledWith(
        'u1',
        'u1',
        organizationScope,
      );
    });

    it('REGRESSION: a plain teacher cannot read a colleague dashboard', async () => {
      // @Roles admits TEACHER, and the raw path param went straight into the
      // query — so any teacher could read any colleague's marked/unmarked
      // session counts and attendance rate, and enumerate staff by probing ids.
      mockAttendanceService.getTeacherStats = jest.fn();
      expect(() =>
        controller.getTeacherStats(
          { ...req, userRoles: ['teacher'] } as never,
          'someone-else',
        ),
      ).toThrow(/only view your own teacher attendance dashboard/);
      expect(mockAttendanceService.getTeacherStats).not.toHaveBeenCalled();
    });
  });

  describe('updateRecord', () => {
    it('should update attendance record', async () => {
      mockAttendanceService.updateRecord = jest
        .fn()
        .mockResolvedValue({ updated: true });
      await controller.updateRecord('r1', { status: 'present' }, req);
      expect(mockAttendanceService.updateRecord).toHaveBeenCalled();
    });
  });

  describe('upsertEntry (lines 68-69)', () => {
    it('should call service.upsertEntry', async () => {
      const req = authenticatedRequestFixture({
        user: { tenant_id: 'tenant-1', sub: 'u1' },
      });
      mockAttendanceService.upsertEntry = jest
        .fn()
        .mockResolvedValue({ id: 'e1' });
      const result = await controller.upsertEntry({} as any, req);
      expect(result).toBeDefined();
    });
  });

  describe('bulkUpsertEntries (lines 78-79)', () => {
    it('should call service.bulkUpsertEntries', async () => {
      const req = authenticatedRequestFixture({
        user: { tenant_id: 'tenant-1', sub: 'u1' },
      });
      mockAttendanceService.bulkUpsertEntries = jest.fn().mockResolvedValue([]);
      const result = await controller.bulkUpsertEntries([], req);
      expect(result).toBeDefined();
    });
  });

  describe('getClassStats (line 194)', () => {
    it('should call service.getClassStats', async () => {
      const req = { user: { sub: 'user-1' } } as any;
      mockAttendanceService.getClassStats = jest.fn().mockResolvedValue({});
      const result = await controller.getClassStats(req, 'c1', {} as any);
      expect(result).toBeDefined();
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (refusal paths)
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const getSvc = () => controller['attendanceService'] as any;

  describe('branch: upsertEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().upsertEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.upsertEntry({}, noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().upsertEntry).not.toHaveBeenCalled();
    });
  });

  describe('branch: bulkUpsertEntries with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().bulkUpsertEntries = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.bulkUpsertEntries([], noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkUpsertEntries).not.toHaveBeenCalled();
    });
  });

  describe('branch: findOneRecord with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findOneRecord = jest.fn().mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findOneRecord('r1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findOneRecord).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateRecord with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().updateRecord = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateRecord('r1', {}, noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().updateRecord).not.toHaveBeenCalled();
    });
  });

  describe('branch: removeRecord with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().removeRecord = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.removeRecord('r1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().removeRecord).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAllRecords with date filters', () => {
    it('should parse dates when provided', async () => {
      getSvc().findAllRecords = jest.fn().mockResolvedValue([]);
      await controller.findAllRecords(
        { user: { sub: 'u1' } } as any,
        {
          class_id: 'c1',
          date: '2024-01-15',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          page: 2,
          limit: 10,
        } as any,
      );
      expect(getSvc().findAllRecords).toHaveBeenCalledWith(
        'u1',
        'c1',
        expect.any(Date),
        expect.any(Date),
        expect.any(Date),
        2,
        10,
        [],
      );
    });

    it('should pass undefined dates when not provided', async () => {
      getSvc().findAllRecords = jest.fn().mockResolvedValue([]);
      await controller.findAllRecords(
        { user: { sub: 'u1' } } as any,
        {} as any,
        {} as any,
      );
      expect(getSvc().findAllRecords).toHaveBeenCalledWith(
        'u1',
        undefined,
        undefined,
        undefined,
        undefined,
        1,
        25,
        [],
      );
    });
  });

  describe('branch: getStudentStats with date filters', () => {
    it('should parse dates when provided', async () => {
      getSvc().getStudentStats = jest.fn().mockResolvedValue({});
      await controller.getStudentStats({ user: { sub: 'u1' } } as any, 's1', {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      } as any);
      expect(getSvc().getStudentStats).toHaveBeenCalledWith(
        'u1',
        's1',
        expect.any(Date),
        expect.any(Date),
        [],
      );
    });

    it('should pass undefined dates when not provided', async () => {
      getSvc().getStudentStats = jest.fn().mockResolvedValue({});
      await controller.getStudentStats(
        { user: { sub: 'u1' } } as any,
        's1',
        {} as any,
      );
      expect(getSvc().getStudentStats).toHaveBeenCalledWith(
        'u1',
        's1',
        undefined,
        undefined,
        [],
      );
    });
  });

  describe('branch: getClassStats with date filter', () => {
    it('should pin the date to UTC midnight when provided', async () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({});
      await controller.getClassStats({ user: { sub: 'u1' } } as any, 'c1', {
        date: '2024-01-15',
      } as any);
      // @db.Date exact-equality needs UTC midnight (no time component) so the
      // date-only column filter matches rather than returning zero rows.
      expect(getSvc().getClassStats).toHaveBeenCalledWith(
        'u1',
        'c1',
        new Date('2024-01-15T00:00:00Z'),
        [],
      );
    });
  });

  describe('branch: getSchoolStats with date filter', () => {
    it('should pin the date to UTC midnight when provided', async () => {
      getSvc().getSchoolStats = jest.fn().mockResolvedValue({});
      await controller.getSchoolStats(
        { user: { sub: 'u1' } } as any,
        { date: '2024-01-15' } as any,
      );
      expect(getSvc().getSchoolStats).toHaveBeenCalledWith(
        'u1',
        new Date('2024-01-15T00:00:00Z'),
        undefined,
      );
    });

    it('should pass undefined when no date', async () => {
      getSvc().getSchoolStats = jest.fn().mockResolvedValue({});
      await controller.getSchoolStats(
        { user: { sub: 'u1' } } as any,
        {} as any,
      );
      expect(getSvc().getSchoolStats).toHaveBeenCalledWith(
        'u1',
        undefined,
        undefined,
      );
    });
  });

  describe('branch: getTrends with days', () => {
    it('should pass through days when provided', async () => {
      getSvc().getTrends = jest.fn().mockResolvedValue([]);
      await controller.getTrends(
        { user: { sub: 'u1' } } as any,
        { days: 30 } as any,
      );
      expect(getSvc().getTrends).toHaveBeenCalledWith('u1', 30, undefined);
    });

    it('should default to 7 when days not provided', async () => {
      getSvc().getTrends = jest.fn().mockResolvedValue([]);
      await controller.getTrends({ user: { sub: 'u1' } } as any, {} as any);
      expect(getSvc().getTrends).toHaveBeenCalledWith('u1', 7, undefined);
    });
  });

  // =========================================================================
  // Branch coverage — a missing tenant_id is refused with undefined user
  // =========================================================================
  const reqNoUser = () => ({}) as any;

  describe('branch coverage — upsertEntry tenant fallback', () => {
    it('should refuse the request and not call the service when tenant_id missing', async () => {
      getSvc().upsertEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.upsertEntry({}, noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().upsertEntry).not.toHaveBeenCalled();
    });

    it('should refuse the request and not call the service when req.user is undefined', async () => {
      getSvc().upsertEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.upsertEntry({}, reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().upsertEntry).not.toHaveBeenCalled();
    });
  });

  describe('branch coverage — bulkUpsertEntries tenant fallback', () => {
    it('should refuse the request and not call the service when tenant_id missing', async () => {
      getSvc().bulkUpsertEntries = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.bulkUpsertEntries([], noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkUpsertEntries).not.toHaveBeenCalled();
    });

    it('should refuse the request and not call the service when req.user undefined', async () => {
      getSvc().bulkUpsertEntries = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.bulkUpsertEntries([], reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkUpsertEntries).not.toHaveBeenCalled();
    });
  });

  describe('branch coverage — findAllRecords date ternaries', () => {
    it('should parse all dates when provided', () => {
      getSvc().findAllRecords = jest.fn().mockResolvedValue([]);
      controller.findAllRecords(
        { user: { sub: 'u1' } } as any,
        {
          class_id: 'c1',
          date: '2024-01-01',
          startDate: '2024-01-01',
          endDate: '2024-12-31',
          page: 2,
          limit: 10,
        } as any,
      );
      expect(getSvc().findAllRecords).toHaveBeenCalledWith(
        'u1',
        'c1',
        expect.any(Date),
        expect.any(Date),
        expect.any(Date),
        2,
        10,
        [],
      );
    });

    it('should pass undefined dates when not provided', () => {
      getSvc().findAllRecords = jest.fn().mockResolvedValue([]);
      controller.findAllRecords(
        { user: { sub: 'u1' } } as any,
        {} as any,
        {} as any,
      );
      expect(getSvc().findAllRecords).toHaveBeenCalledWith(
        'u1',
        undefined,
        undefined,
        undefined,
        undefined,
        1,
        25,
        [],
      );
    });

    it('should default pagination when null', () => {
      getSvc().findAllRecords = jest.fn().mockResolvedValue([]);
      controller.findAllRecords(
        { user: { sub: 'u1' } } as any,
        { page: null, limit: null } as any,
      );
      expect(getSvc().findAllRecords).toHaveBeenCalledWith(
        'u1',
        undefined,
        undefined,
        undefined,
        undefined,
        1,
        25,
        [],
      );
    });
  });

  describe('branch coverage — findOneRecord tenant fallback', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findOneRecord = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findOneRecord('r1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findOneRecord).not.toHaveBeenCalled();
    });

    it('should pass tenant_id when present', () => {
      getSvc().findOneRecord = jest.fn().mockResolvedValue({});
      controller.findOneRecord('r1', req);
      expect(getSvc().findOneRecord).toHaveBeenCalledWith('r1', 't1', 'u1', []);
    });
  });

  describe('branch coverage — updateRecord tenant fallback', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().updateRecord = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateRecord('r1', {}, noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().updateRecord).not.toHaveBeenCalled();
    });
  });

  describe('branch coverage — removeRecord tenant fallback', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().removeRecord = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.removeRecord('r1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().removeRecord).not.toHaveBeenCalled();
    });
  });

  describe('branch coverage — getStudentStats date ternaries', () => {
    it('should parse dates when provided', () => {
      getSvc().getStudentStats = jest.fn().mockResolvedValue({});
      controller.getStudentStats({ user: { sub: 'u1' } } as any, 'stu1', {
        startDate: '2024-01-01',
        endDate: '2024-12-31',
      } as any);
      expect(getSvc().getStudentStats).toHaveBeenCalledWith(
        'u1',
        'stu1',
        expect.any(Date),
        expect.any(Date),
        [],
      );
    });

    it('should pass undefined dates when not provided', () => {
      getSvc().getStudentStats = jest.fn().mockResolvedValue({});
      controller.getStudentStats(
        { user: { sub: 'u1' } } as any,
        'stu1',
        {} as any,
      );
      expect(getSvc().getStudentStats).toHaveBeenCalledWith(
        'u1',
        'stu1',
        undefined,
        undefined,
        [],
      );
    });
  });

  describe('branch coverage — getClassStats date ternary', () => {
    it('should parse date to UTC midnight when provided', () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({});
      controller.getClassStats({ user: { sub: 'u1' } } as any, 'c1', {
        date: '2024-01-01',
      } as any);
      expect(getSvc().getClassStats).toHaveBeenCalledWith(
        'u1',
        'c1',
        new Date('2024-01-01T00:00:00Z'),
        [],
      );
    });

    it('should pass undefined when date not provided', () => {
      getSvc().getClassStats = jest.fn().mockResolvedValue({});
      controller.getClassStats({ user: { sub: 'u1' } } as any, 'c1', {} as any);
      expect(getSvc().getClassStats).toHaveBeenCalledWith(
        'u1',
        'c1',
        undefined,
        [],
      );
    });
  });

  describe('branch coverage — getSchoolStats date ternary', () => {
    it('should parse date to UTC midnight when provided', () => {
      getSvc().getSchoolStats = jest.fn().mockResolvedValue({});
      controller.getSchoolStats(
        { user: { sub: 'u1' } } as any,
        { date: '2024-01-01' } as any,
      );
      expect(getSvc().getSchoolStats).toHaveBeenCalledWith(
        'u1',
        new Date('2024-01-01T00:00:00Z'),
        undefined,
      );
    });

    it('should pass undefined when date not provided', () => {
      getSvc().getSchoolStats = jest.fn().mockResolvedValue({});
      controller.getSchoolStats({ user: { sub: 'u1' } } as any, {} as any);
      expect(getSvc().getSchoolStats).toHaveBeenCalledWith(
        'u1',
        undefined,
        undefined,
      );
    });
  });

  describe('branch coverage — getTrends days nullish', () => {
    it('should default to 7 when days is null', async () => {
      getSvc().getTrends = jest.fn().mockResolvedValue([]);
      await controller.getTrends(
        { user: { sub: 'u1' } } as any,
        { days: null } as any,
      );
      // days is bounded (1..365) by the DTO; nullish-coalescing yields the
      // default 7. parseInt/NaN path is gone, so no Invalid Date can reach Prisma.
      expect(getSvc().getTrends).toHaveBeenCalledWith('u1', 7, undefined);
    });
  });

  // ========== MISSING IDENTITY: FAIL CLOSED ==========

  // Every route reads its actor (and, where it takes one, its tenant) from the
  // verified JWT. Without them the request must be refused before the service
  // is reached (Prisma runs as service_role: an unscoped call is a leak).
  type IdentityRoute = [
    name: string,
    service: keyof AttendanceService,
    call: (r: AnyRouteRequest) => unknown,
    refusal: typeof ForbiddenException | typeof UnauthorizedException,
  ];
  const ID = '00000000-0000-0000-0000-000000000001';
  // getStudentStats/getClassStats/getSchoolStats/getTeacherStats/getTrends are
  // NOT in this table: attendance-stats.controller.ts reads req.user.sub with
  // no requireActorId, so a claimless request reaches the service (reported
  // as a product defect, G6.4 partition 2; RolesGuard refuses it upstream).
  const identityRoutes = (): IdentityRoute[] => [
    [
      'upsertEntry',
      'upsertEntry',
      (r) => typed.write.upsertEntry(new UpsertAttendanceEntryDto(), r),
      ForbiddenException,
    ],
    [
      'bulkUpsertEntries',
      'bulkUpsertEntries',
      (r) => typed.write.bulkUpsertEntries([], r),
      ForbiddenException,
    ],
    [
      'findOneRecord',
      'findOneRecord',
      (r) => typed.base.findOneRecord(ID, r),
      ForbiddenException,
    ],
    [
      'updateRecord',
      'updateRecord',
      (r) => typed.base.updateRecord(ID, new UpdateAttendanceRecordDto(), r),
      ForbiddenException,
    ],
    [
      'removeRecord',
      'removeRecord',
      (r) => typed.base.removeRecord(ID, r),
      ForbiddenException,
    ],
    [
      'findAllRecords',
      'findAllRecords',
      (r) => typed.base.findAllRecords(r, new AttendanceRecordsQueryDto()),
      UnauthorizedException,
    ],
    [
      'createRecord',
      'createRecord',
      (r) => typed.write.createRecord(r, new CreateAttendanceRecordDto()),
      UnauthorizedException,
    ],
    [
      'markBulkAttendance',
      'markBulkAttendance',
      (r) => typed.write.markBulkAttendance(r, new BulkMarkAttendanceDto()),
      ForbiddenException,
    ],
  ];
  /** A request whose user carries only `user` (no claims), or no user at all. */
  type AnyRouteRequest = Request & RoleScopedRequest;
  function scopedRequest(user?: Partial<AuthUser>): AnyRouteRequest {
    const scoped: RoleScopedRequest = {
      user: { sub: '' },
      userRoles: ['teacher'],
    };
    const r = Object.assign(requestFixture(), scoped);
    if (user === undefined) {
      Reflect.deleteProperty(r, 'user');
      return r;
    }
    Reflect.deleteProperty(r.user, 'sub');
    Object.assign(r.user, user);
    return r;
  }
  const IDENTITY_SHAPES: [string, () => AnyRouteRequest][] = [
    ['user absent', () => scopedRequest()],
    ['user empty', () => scopedRequest({})],
    [
      'falsy tenant/sub',
      () => scopedRequest({ sub: '', tenant_id: '', userId: '' }),
    ],
  ];

  describe.each(IDENTITY_SHAPES)('request with %s', (_shape, build) => {
    it.each(identityRoutes().map((r) => [r[0], r]))(
      '%s is refused and never reaches the service',
      async (_name, route) => {
        const [, method, call, refusal] = route as IdentityRoute;
        const svc = jest.fn();
        Object.assign(typed.service, { [method]: svc });
        await expect(
          Promise.resolve().then(() => call(build())),
        ).rejects.toThrow(refusal);
        expect(svc).not.toHaveBeenCalled();
      },
    );
  });

  describe('restored stats identity characterizations (not an authorization approval)', () => {
    // These ten formerly swallowed calls were not in identityRoutes(). Preserve
    // their observable outcomes; missing actor validation remains a follow-up.
    type StatsMethod =
      'getStudentStats' | 'getClassStats' | 'getSchoolStats' | 'getTrends';
    const statsCases: Array<
      [StatsMethod, (r: AnyRouteRequest) => unknown, unknown[]]
    > = [
      [
        'getStudentStats',
        (r) =>
          typed.stats.getStudentStats(r, 'id1', new AttendanceStatsQueryDto()),
        [undefined, 'id1', undefined, undefined, []],
      ],
      [
        'getClassStats',
        (r) => typed.stats.getClassStats(r, 'id1', new ClassStatsQueryDto()),
        [undefined, 'id1', undefined, []],
      ],
      [
        'getSchoolStats',
        (r) => typed.stats.getSchoolStats(r, new ClassStatsQueryDto()),
        [undefined, undefined, undefined],
      ],
      [
        'getTrends',
        (r) => typed.stats.getTrends(r, new AttendanceTrendsQueryDto()),
        [undefined, 7, undefined],
      ],
    ];

    it.each(statsCases)('%s null', (method, call) => {
      const svc = jest.fn();
      Object.assign(typed.service, { [method]: svc });
      expect(() => call(authenticatedRequestFixture({}))).toThrow(TypeError);
      expect(svc).not.toHaveBeenCalled();
    });

    it.each(statsCases)('%s user-empty', (method, call, args) => {
      const sentinel = { stats: 'restored-result' };
      const svc = jest.fn().mockReturnValue(sentinel);
      Object.assign(typed.service, { [method]: svc });
      const empty = authenticatedRequestFixture({ user: {} });
      expect(call(empty)).toBe(sentinel);
      expect(svc).toHaveBeenCalledTimes(1);
      expect(svc).toHaveBeenCalledWith(...args);
    });

    it('getTeacherStats null', () => {
      const svc = jest.fn();
      Object.assign(typed.service, { getTeacherStats: svc });
      expect(() =>
        typed.stats.getTeacherStats(authenticatedRequestFixture({}), 'id1'),
      ).toThrow(TypeError);
      expect(svc).not.toHaveBeenCalled();
    });

    it('getTeacherStats user-empty', () => {
      const svc = jest.fn();
      Object.assign(typed.service, { getTeacherStats: svc });
      expect(() =>
        typed.stats.getTeacherStats(
          authenticatedRequestFixture({ user: {} }),
          'id1',
        ),
      ).toThrow(ForbiddenException);
      expect(svc).not.toHaveBeenCalled();
    });
  });

  describe('AttendanceTrendsQueryDto.days validation', () => {
    // Mirrors the global ValidationPipe (transform + whitelist).
    const validate = (raw: Record<string, unknown>) => {
      const dto = plainToInstance(AttendanceTrendsQueryDto, raw, {
        enableImplicitConversion: false,
      });
      return classValidate(dto);
    };

    it('coerces a numeric string to a number', async () => {
      const dto = plainToInstance(AttendanceTrendsQueryDto, { days: '30' });
      const errors = await classValidate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.days).toBe(30);
      expect(typeof dto.days).toBe('number');
    });

    it('rejects a non-numeric days value (no NaN reaches the service)', async () => {
      const errors = await validate({ days: 'abc' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('days');
    });

    it('rejects days below the minimum (0)', async () => {
      const errors = await validate({ days: '0' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('days');
    });

    it('rejects days above the maximum (366)', async () => {
      const errors = await validate({ days: '366' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('days');
    });

    it('allows days to be omitted', async () => {
      const errors = await validate({});
      expect(errors).toHaveLength(0);
    });
  });
});
