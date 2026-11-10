import { UpsertAttendanceEntryDto } from './dto/upsert-attendance-entry.dto';
import { requestFixture } from '../../test/request-fixture';
import { ForbiddenException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceWriteController } from './attendance-write.controller';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AttendanceWriteController', () => {
  let controller: AttendanceWriteController;

  const mockAttendanceService = {
    createRecord: jest.fn(),
    upsertEntry: jest.fn(),
    bulkUpsertEntries: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AttendanceWriteController],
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
      .compile();

    controller = module.get<AttendanceWriteController>(
      AttendanceWriteController,
    );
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

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createRecord', () => {
    it('should delegate to service with sub and dto', async () => {
      mockAttendanceService.createRecord.mockResolvedValue({ id: 'r1' });
      const dto: any = { class_id: 'c1', date: '2026-04-01' };
      const result = await controller.createRecord(req, dto);
      expect(mockAttendanceService.createRecord).toHaveBeenCalledWith(
        'u1',
        dto,
        req.userRoles, // object-level authz: caller roles are forwarded
      );
      expect(result).toEqual({ id: 'r1' });
    });
  });

  describe('upsertEntry', () => {
    it('should delegate with tenant_id', async () => {
      mockAttendanceService.upsertEntry.mockResolvedValue({ id: 'e1' });
      const dto: any = { studentId: 's1' };
      const result = await controller.upsertEntry(dto, req);
      // Object-level authz: caller id + roles are forwarded so a plain teacher
      // can only upsert an entry into a class assigned to them (mirrors bulk).
      expect(mockAttendanceService.upsertEntry).toHaveBeenCalledWith(
        dto,
        't1',
        'u1',
        req.userRoles,
      );
      expect(result).toEqual({ id: 'e1' });
    });

    it('forwards caller id + roles for the object-level ownership gate', async () => {
      mockAttendanceService.upsertEntry.mockResolvedValue({ id: 'e1' });
      const dto: any = { studentId: 's1' };
      const reqWithRoles: any = {
        user: { sub: 'teacher-1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      await controller.upsertEntry(dto, reqWithRoles);
      expect(mockAttendanceService.upsertEntry).toHaveBeenCalledWith(
        dto,
        't1',
        'teacher-1',
        ['teacher'],
      );
    });

    it('should refuse the request and not call the service when missing', async () => {
      mockAttendanceService.upsertEntry.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertEntry(
            new UpsertAttendanceEntryDto(),
            requestFixture({ user: { sub: 'u1' } }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAttendanceService.upsertEntry).not.toHaveBeenCalled();
    });

    it('should refuse the request and not call the service when user undefined', async () => {
      mockAttendanceService.upsertEntry.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertEntry(
            new UpsertAttendanceEntryDto(),
            requestFixture({}),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAttendanceService.upsertEntry).not.toHaveBeenCalled();
    });
  });

  describe('bulkUpsertEntries', () => {
    it('should delegate with tenant_id', async () => {
      mockAttendanceService.bulkUpsertEntries.mockResolvedValue([]);
      const dtos: any = [{ studentId: 's1' }];
      const result = await controller.bulkUpsertEntries(dtos, req);
      expect(mockAttendanceService.bulkUpsertEntries).toHaveBeenCalledWith(
        dtos,
        't1',
        'u1', // object-level authz: caller id forwarded
        req.userRoles, // ...and caller roles
      );
      expect(result).toEqual([]);
    });

    it('should refuse the request and not call the service when missing', async () => {
      mockAttendanceService.bulkUpsertEntries.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.bulkUpsertEntries(
            [],
            requestFixture({ user: { sub: 'u1' } }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAttendanceService.bulkUpsertEntries).not.toHaveBeenCalled();
    });

    it('should refuse the request and not call the service when user undefined', async () => {
      mockAttendanceService.bulkUpsertEntries.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.bulkUpsertEntries([], requestFixture({})),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAttendanceService.bulkUpsertEntries).not.toHaveBeenCalled();
    });
  });

  // Row FR-012 (BP-ATTENDANCE-POLICY-001): no "mark all present" and no
  // single-status bulk mark exists in FIRST_SCHOOL_PORTAL_V1; the route is absent.
  describe('FR-012 no bulk single-status mark route', () => {
    it('has no markBulkAttendance handler on the controller', () => {
      expect('markBulkAttendance' in controller).toBe(false);
    });

    it('registers no POST records/bulk route', () => {
      const routes = Reflect.ownKeys(AttendanceWriteController.prototype)
        .filter((key) => key !== 'constructor')
        .map((key) =>
          Reflect.getMetadata(
            PATH_METADATA,
            AttendanceWriteController.prototype[
              key as keyof AttendanceWriteController
            ],
          ),
        );
      expect(routes).not.toContain('records/bulk');
    });
  });
});
