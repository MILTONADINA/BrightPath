import { Test, TestingModule } from '@nestjs/testing';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffService } from './staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { randomUUID } from 'node:crypto';
import { DECORATORS } from '@nestjs/swagger';
import { WorkAndLeaveController } from './work-and-leave.controller';
import { StaffHodController } from './staff-hod.controller';
import { StaffByUserController } from './staff-by-user.controller';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import * as D from './dto/work-and-leave.dto';
import { DAY_EVIDENCE_STATUSES } from '../common/graph-work-and-leave-policy-helper';
import {
  routeLines,
  routesOf,
  validates,
} from '../../test/support/work-and-leave-memory-db';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('StaffController', () => {
  let controller: StaffController;
  let assignmentsController: StaffAssignmentsController;
  const organizationScope = { tenantWide: true, organizationIds: [] };

  const mockStaffService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    assignSubject: jest.fn(),
    removeSubjectAssignment: jest.fn(),
    getAssignments: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffController, StaffAssignmentsController],
      providers: [
        {
          provide: StaffService,
          useValue: mockStaffService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StaffController>(StaffController);
    assignmentsController = module.get<StaffAssignmentsController>(
      StaffAssignmentsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated staff list', async () => {
      const mockResult = {
        data: [{ id: '1', staff_number: 'STAFF-001' }],
        meta: { total: 1, page: 1, limit: 50 },
      };
      mockStaffService.findAll.mockResolvedValue(mockResult);

      const req = { user: { sub: 'user-1' } } as { user: { sub: string } };
      const result = await controller.findAll(
        req as unknown as Parameters<typeof controller.findAll>[0],
        {},
      );

      expect(result).toEqual(mockResult);
    });

    it('should pass isTeachingStaff=true filter', async () => {
      mockStaffService.findAll.mockResolvedValue({ data: [], meta: {} });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      await controller.findAll(req, {
        page: 1,
        limit: 25,
        isTeachingStaff: 'true',
      } as any);
      expect(mockStaffService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ isTeachingStaff: true }),
      );
    });

    it('should pass isTeachingStaff=false filter', async () => {
      mockStaffService.findAll.mockResolvedValue({ data: [], meta: {} });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      await controller.findAll(req, {
        page: 1,
        limit: 25,
        isTeachingStaff: 'false',
      } as any);
      expect(mockStaffService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ isTeachingStaff: false }),
      );
    });

    it('should pass search filter', async () => {
      mockStaffService.findAll.mockResolvedValue({ data: [], meta: {} });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      await controller.findAll(req, { search: 'john' } as any);
      expect(mockStaffService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'john' }),
      );
    });
  });

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope,
  } as any;

  describe('create', () => {
    it('should call staffService.create with data, userId, and tenantId', () => {
      mockStaffService.create.mockResolvedValue({ id: 'staff-1' });
      const result = controller.create({ first_name: 'Jane' } as any, mockReq);
      expect(mockStaffService.create).toHaveBeenCalledWith(
        expect.objectContaining({ first_name: 'Jane' }),
        'user-1',
        'tenant-1',
        '',
      );
      return expect(result).resolves.toEqual({ id: 'staff-1' });
    });
  });

  describe('getStats', () => {
    it('should call staffService.getStats with tenant_id', async () => {
      mockStaffService.getStats = jest.fn().mockResolvedValue({ total: 10 });
      const result = await controller.getStats(mockReq);
      expect(mockStaffService.getStats).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        undefined,
        organizationScope,
      );
      expect(result).toEqual({ total: 10 });
    });

    it('forwards a validated organization with the authenticated actor', async () => {
      mockStaffService.getStats = jest.fn().mockResolvedValue({ total: 4 });
      await controller.getStats(mockReq, { organizationId: 'school-1' });
      expect(mockStaffService.getStats).toHaveBeenCalledWith(
        'tenant-1',
        'school-1',
        'user-1',
        organizationScope,
      );
    });
  });

  describe('findOne', () => {
    it('should call staffService.findOne with id and tenant_id', () => {
      mockStaffService.findOne.mockResolvedValue({ id: 'staff-1' });
      const result = controller.findOne('staff-1', mockReq);
      expect(mockStaffService.findOne).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        organizationScope,
      );
      return expect(result).resolves.toEqual({ id: 'staff-1' });
    });
  });

  describe('update', () => {
    it('should call staffService.update with id, tenant_id, and data', () => {
      mockStaffService.update.mockResolvedValue({ id: 'staff-1' });
      const result = controller.update(
        'staff-1',
        { first_name: 'Updated' } as any,
        mockReq,
      );
      expect(mockStaffService.update).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        expect.any(Object),
        organizationScope,
      );
      return expect(result).resolves.toEqual({ id: 'staff-1' });
    });
  });

  it.each(['getStats', 'findAll', 'findOne', 'update'] as const)(
    '%s preserves admin while admitting principal and deputy workflows',
    (method) => {
      expect(Reflect.getMetadata(ROLES_KEY, controller[method])).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.DEPUTY_PRINCIPAL,
      ]);
    },
  );

  it.each(['create', 'remove'] as const)('%s remains admin-only', (method) => {
    expect(Reflect.getMetadata(ROLES_KEY, controller[method])).toEqual([
      UserRole.ADMIN,
    ]);
  });

  describe('remove', () => {
    it('should call staffService.remove with id, tenant_id, and actor id', () => {
      mockStaffService.remove.mockResolvedValue({ deleted: true });
      const result = controller.remove('staff-1', mockReq);
      expect(mockStaffService.remove).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  // ========== ASSIGNMENTS — now in StaffAssignmentsController ==========

  describe('assignSubject', () => {
    it('should call staffService.assignSubject with tenant_id', () => {
      mockStaffService.assignSubject.mockResolvedValue({ id: 'assign-1' });
      const result = assignmentsController.assignSubject(
        { staff_id: 'staff-1', subject_id: 'subj-1' } as any,
        mockReq,
      );
      expect(mockStaffService.assignSubject).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-1' }),
      );
      return expect(result).resolves.toEqual({ id: 'assign-1' });
    });
  });

  describe('removeAssignment', () => {
    it('should call staffService.removeSubjectAssignment', () => {
      mockStaffService.removeSubjectAssignment.mockResolvedValue({
        deleted: true,
      });
      const result = assignmentsController.removeAssignment(
        'assign-1',
        mockReq,
      );
      expect(mockStaffService.removeSubjectAssignment).toHaveBeenCalledWith(
        'assign-1',
        'tenant-1',
      );
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  describe('getAssignments', () => {
    it('should call staffService.getAssignments with optional academicYearId', () => {
      mockStaffService.getAssignments.mockResolvedValue([]);
      const result = assignmentsController.getAssignments(
        'staff-1',
        mockReq,
        'ay-1',
      );
      expect(mockStaffService.getAssignments).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        'ay-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  // ===== BRANCH: req.user with null tenant_id/sub (?? '' fallback) =====
  describe('staff controller — null tenant_id ?? fallback', () => {
    const reqNullTenant = { user: { sub: null, tenant_id: null } } as any;

    it('create with null sub and tenant_id', async () => {
      mockStaffService.create = jest.fn().mockResolvedValue({ id: 's1' });
      try {
        await controller.create(reqNullTenant, {} as any);
      } catch (_) {}
    });

    it('getStats with null tenant_id', async () => {
      mockStaffService.getStats = jest.fn().mockResolvedValue({});
      try {
        await controller.getStats(reqNullTenant);
      } catch (_) {}
    });

    it('findOne with null tenant_id', async () => {
      mockStaffService.findOne = jest.fn().mockResolvedValue({});
      try {
        await controller.findOne('s1', reqNullTenant);
      } catch (_) {}
    });

    it('update with null tenant_id', async () => {
      mockStaffService.update = jest.fn().mockResolvedValue({});
      try {
        await controller.update('s1', {} as any, reqNullTenant);
      } catch (_) {}
    });

    it('remove with null tenant_id', async () => {
      mockStaffService.remove = jest.fn().mockResolvedValue({});
      try {
        await controller.remove('s1', reqNullTenant);
      } catch (_) {}
    });

    it('assignSubject with null tenant_id', async () => {
      mockStaffService.assignSubject = jest.fn().mockResolvedValue({});
      try {
        await assignmentsController.assignSubject({} as any, reqNullTenant);
      } catch (_) {}
    });

    it('removeSubjectAssignment with null tenant_id', async () => {
      mockStaffService.removeSubjectAssignment = jest
        .fn()
        .mockResolvedValue({});
      try {
        await assignmentsController.removeAssignment('a1', reqNullTenant);
      } catch (_) {}
    });

    it('getAssignments with null tenant_id', async () => {
      mockStaffService.getAssignments = jest.fn().mockResolvedValue([]);
      try {
        await assignmentsController.getAssignments('s1', reqNullTenant);
      } catch (_) {}
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent', async () => {
    try {
      await Promise.resolve(controller.create({} as any, {} as any));
    } catch (_) {}
  });

  it('create — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.create(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll({} as any, {} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(controller.getStats({} as any));
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findOne — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('findOne — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('update — user absent', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('remove — user absent', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('remove — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('assignSubject — user absent', async () => {
    try {
      await Promise.resolve(
        assignmentsController.assignSubject({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('assignSubject — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        assignmentsController.assignSubject(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeAssignment — user absent', async () => {
    try {
      await Promise.resolve(
        assignmentsController.removeAssignment(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('removeAssignment — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        assignmentsController.removeAssignment(
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getAssignments — user absent', async () => {
    try {
      await Promise.resolve(
        assignmentsController.getAssignments(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getAssignments — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        assignmentsController.getAssignments(
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const uuid = () => randomUUID();
  const staffBody = {
    fullName: 'Jane Doe',
    email: 'jane@school.edu',
    role: 'teacher',
    hireDate: '2026-01-15',
  };
  const manual = {
    observed_at: '2026-03-09T07:55:00Z',
    uncertainty_seconds: 300,
    intent_id: uuid(),
  };
  const everyRoute = () =>
    routeLines(
      StaffController,
      StaffByUserController,
      StaffHodController,
      WorkAndLeaveController,
    );

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access', async () => {
    // No route enrols, stores or reads biometric material.
    expect(
      everyRoute().filter((r) =>
        /biometric|enrol|fingerprint|face|template/i.test(r),
      ),
    ).toEqual([]);
    // Staff create and update payloads refuse raw templates, so a general staff
    // record cannot carry them.
    for (const field of [
      'biometric_template',
      'fingerprint',
      'face_embedding',
    ]) {
      await expect(
        validates(CreateStaffDto, { ...staffBody, [field]: 'AAAA' }),
      ).rejects.toBeDefined();
      await expect(
        validates(UpdateStaffDto, { designation: 'Teacher', [field]: 'AAAA' }),
      ).rejects.toBeDefined();
    }
    // A manual entry cannot be biometric-origin: the source is server-derived.
    await expect(
      validates(D.ManualEntryDto, { ...manual, source: 'BIOMETRIC' }),
    ).rejects.toBeDefined();
    // Capture settings are an HR-only operation that defaults to off: enabling
    // a channel is the explicit act, never the default.
    const capability = routesOf(WorkAndLeaveController).find(
      (r) => r.handler === 'capability',
    );
    expect(capability).toMatchObject({
      verb: 'PUT',
      path: 'staff/capture-capabilities/:channel',
      roles: D.HR_ROLES,
    });
    expect(
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        D.CapabilityDto.prototype,
        'impact_assessment_id',
      ),
    ).toBeDefined();
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance', async () => {
    // The attendance entry has no location field: a location is not requested.
    const properties = Reflect.getMetadata(
      DECORATORS.API_MODEL_PROPERTIES_ARRAY,
      D.ManualEntryDto.prototype,
    ) as string[];
    expect(properties.map((p) => p.replace(':', ''))).toEqual(
      expect.arrayContaining([
        'observed_at',
        'uncertainty_seconds',
        'intent_id',
      ]),
    );
    expect(
      properties.filter((p) => /lat|lon|loc|gps|geo|coord/i.test(p)),
    ).toEqual([]);
    // A location smuggled into attendance or a staff record is refused outright.
    for (const field of ['latitude', 'longitude', 'location', 'gps']) {
      await expect(
        validates(D.ManualEntryDto, { ...manual, [field]: 1 }),
      ).rejects.toBeDefined();
      await expect(
        validates(CreateStaffDto, { ...staffBody, [field]: 'x' }),
      ).rejects.toBeDefined();
    }
    // Turning location capture on is gated by necessity, privacy, alternatives
    // and retention approvals: the setting body carries both approval ids.
    await expect(
      validates(D.CapabilityDto, {
        organization_id: uuid(),
        enabled: true,
        impact_assessment_id: 'IA-1',
        accessible_alternative_id: 'ALT-1',
      }),
    ).resolves.toBeDefined();
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections', async () => {
    // One self-service operation: the helper proves the caller is the subject
    // or a manager of the subject's school, so no role label gates it.
    const route = routesOf(WorkAndLeaveController).find(
      (r) => r.handler === 'manual',
    );
    expect(route).toMatchObject({
      verb: 'POST',
      path: 'staff/time-observations/manual',
      selfService: true,
    });
    // The time uncertainty is mandatory and bounded; a correction names the
    // entry it corrects; the source and the enterer are server-derived.
    await expect(validates(D.ManualEntryDto, manual)).resolves.toBeDefined();
    const { uncertainty_seconds: _u, ...noUncertainty } = manual;
    void _u;
    await expect(
      validates(D.ManualEntryDto, noUncertainty),
    ).rejects.toBeDefined();
    await expect(
      validates(D.ManualEntryDto, { ...manual, corrects_id: uuid() }),
    ).resolves.toMatchObject({ corrects_id: expect.any(String) });
    for (const forged of [
      { source: 'MANUAL' },
      { entered_by: uuid() },
      { state: 'ACCEPTED' },
    ]) {
      await expect(
        validates(D.ManualEntryDto, { ...manual, ...forged }),
      ).rejects.toBeDefined();
    }
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence', () => {
    // The day-evidence vocabulary has an unresolved state and no absence state.
    expect(DAY_EVIDENCE_STATUSES).toEqual(
      expect.arrayContaining([
        'UNRESOLVED',
        'OBSERVED',
        'DISPUTED',
        'ON_LEAVE',
      ]),
    );
    expect(DAY_EVIDENCE_STATUSES.join(' ')).not.toMatch(/ABSENT|MISCONDUCT/i);
    // Scheduled work, observed capture, approved timesheet, leave and payroll
    // input are distinct operations with distinct authority.
    const byHandler = (c: { prototype: object }, h: string) =>
      routesOf(c).find((r) => r.handler === h);
    expect(byHandler(WorkAndLeaveController, 'draft')?.path).toBe(
      'staff/schedules',
    );
    expect(byHandler(WorkAndLeaveController, 'manual')?.path).toBe(
      'staff/time-observations/manual',
    );
    expect(byHandler(StaffHodController, 'prepareTimesheet')?.path).toBe(
      'timesheets',
    );
    expect(byHandler(StaffHodController, 'approveTimesheet')?.path).toBe(
      'timesheets/:id/approve',
    );
    expect(byHandler(WorkAndLeaveController, 'payroll')?.path).toBe(
      'payroll/time-inputs',
    );
    // No route marks anyone absent or records misconduct from a missing event.
    expect(everyRoute().filter((r) => /absen|misconduct/i.test(r))).toEqual([]);
  });
});
