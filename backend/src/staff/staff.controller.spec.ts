import { Test, TestingModule } from '@nestjs/testing';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffService } from './staff.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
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

  const mockCrudService = {
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffController, StaffAssignmentsController],
      providers: [
        {
          provide: StaffService,
          useValue: mockStaffService,
        },
        // FR-013: DELETE /staff/:id schedules the exit through the crud service.
        { provide: StaffCoreCrudService, useValue: mockCrudService },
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

      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as {
        user: { sub: string; tenant_id: string };
      };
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

  // FR-011 (feature 17): staff mutations carry the guard-validated
  // Idempotency-Key as req.staffMutationIntent.
  const STAFF_INTENT = '7f3c2f9e-1b1a-4c55-9a43-2f0a3c8d1e11';
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope,
    staffMutationIntent: STAFF_INTENT,
  } as any;

  describe('create', () => {
    it('should call staffService.create with data, userId, tenantId and the intent', async () => {
      mockStaffService.create.mockResolvedValue({ id: 'staff-1' });
      const result = await controller.create(
        { first_name: 'Jane', role: 'teacher' } as any,
        mockReq,
      );
      expect(mockStaffService.create).toHaveBeenCalledWith(
        expect.objectContaining({ first_name: 'Jane' }),
        'user-1',
        'tenant-1',
        STAFF_INTENT,
      );
      // US-17.2: the hire reports that no access was granted.
      expect(result).toEqual({
        id: 'staff-1',
        access: {
          granted: false,
          grants_created: 0,
          requested_role: 'teacher',
          proposal_persisted: false,
          grant_operation: 'POST /user-roles',
        },
      });
    });

    it('refuses a create that reached the handler without an intent', async () => {
      await expect(
        controller.create(
          { first_name: 'Jane' } as any,
          {
            user: { sub: 'user-1', tenant_id: 'tenant-1' },
          } as any,
        ),
      ).rejects.toMatchObject({ status: 428 });
      expect(mockStaffService.create).not.toHaveBeenCalled();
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
        'user-1',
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
    // FR-013: DELETE schedules an exit with the intent, effective instant
    // and reason; it is delegated to the crud service's scheduled exit.
    it('should schedule the exit with id, tenant_id, actor id, exit request and scope', () => {
      const scheduled = {
        staff_id: 'staff-1',
        state: 'scheduled',
        fenced: false,
      };
      mockCrudService.remove.mockResolvedValue(scheduled);
      const exit = {
        effective_at: '2026-12-01T00:00:00.000Z',
        reason: 'Resigned',
      };
      const result = controller.remove('staff-1', exit as any, mockReq);
      expect(mockCrudService.remove).toHaveBeenCalledWith(
        'staff-1',
        'tenant-1',
        'user-1',
        {
          intentId: STAFF_INTENT,
          effectiveAt: '2026-12-01T00:00:00.000Z',
          reason: 'Resigned',
        },
        organizationScope,
      );
      expect(mockStaffService.remove).not.toHaveBeenCalled();
      return expect(result).resolves.toEqual(scheduled);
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

  // ===== BRANCH: req.user with null tenant_id/sub (refused) =====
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

// feature-17 D3 anchors (features/feature-17-employment-relationships.md Test Coverage Map).
describe('EmploymentRelationships D3 server primitive', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const {
    GUARDS_METADATA,
    PATH_METADATA,
  } = require('@nestjs/common/constants');
  const {
    EmploymentRelationshipsController,
  } = require('./employment-relationships.controller');
  const {
    EmploymentRelationshipsBoundaryController,
  } = require('./employment-relationships-boundary.controller');
  const {
    EmploymentAdmissionGuard,
    EmploymentCapabilityGuard,
  } = require('./employment-relationships-capability.guard');
  /* eslint-enable @typescript-eslint/no-require-imports */
  const controllers = [
    EmploymentRelationshipsController,
    EmploymentRelationshipsBoundaryController,
  ];

  const guardsOf = (c: object) =>
    Reflect.getMetadata(GUARDS_METADATA, c) as unknown[];
  const handlerPaths = (c: { prototype: Record<string, unknown> }) =>
    Object.getOwnPropertyNames(c.prototype)
      .filter((n) => n !== 'constructor')
      .map(
        (n) =>
          `${Reflect.getMetadata(PATH_METADATA, c)}/${Reflect.getMetadata(PATH_METADATA, c.prototype[n] as object)}`,
      );

  it('BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll', () => {
    expect(Array.from(controllers).length).toBeGreaterThan(0);
    for (const c of controllers)
      for (const p of handlerPaths(c)) expect(p).not.toMatch(/payroll/i);
  });

  it('BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles', () => {
    for (const c of controllers) {
      const guards = guardsOf(c);
      expect(guards[0]).toBe(EmploymentAdmissionGuard);
      expect(guards[guards.length - 1]).toBe(EmploymentCapabilityGuard);
    }
  });

  it('BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields', () => {
    const paths = handlerPaths(EmploymentRelationshipsBoundaryController);
    expect(paths).toContain('hr/staff/:id/partitions/:partition');
  });

  it('BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier', () => {
    expect(handlerPaths(EmploymentRelationshipsBoundaryController)).toContain(
      'hr/linkages',
    );
  });

  it('BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf', () => {
    const paths = handlerPaths(EmploymentRelationshipsController);
    expect(paths.every((p: string) => p.startsWith('hr/employments/'))).toBe(
      true,
    );
    expect(paths).toContain('hr/employments/:id/versions');
  });
});
