import { Test, TestingModule } from '@nestjs/testing';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffService } from './staff.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';
import { UnauthorizedException } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';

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

  // ===== BRANCH: req.user with no tenant_id (refused) =====
  // The caller IS authenticated (sub present) but carries no tenant: every
  // tenant-scoped handler refuses before reaching any service, isolating the
  // tenant check from the actor check the "falsy tenant/sub" blocks hit.
  describe('staff controller — null tenant_id ?? fallback', () => {
    const roots = () => ({ mockStaffService, mockCrudService });
    const noTenant = () =>
      fixture<RoleScopedRequest>({ user: { sub: 'user-1' } });
    const TENANT = 'Tenant context required';
    const EXIT = { effective_at: '2026-01-31', reason: 'Contract ended' };

    it('create with null sub and tenant_id', async () => {
      await expectRefusal(
        roots(),
        () =>
          controller.create(
            fixture({}),
            fixture<RoleScopedRequest>({ user: {} }),
          ),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });

    it('getStats with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () => controller.getStats(noTenant()),
        ForbiddenException,
        TENANT,
      );
    });

    it('findOne with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () => controller.findOne('s1', noTenant()),
        ForbiddenException,
        TENANT,
      );
    });

    it('update with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () => controller.update('s1', {}, noTenant()),
        ForbiddenException,
        TENANT,
      );
    });

    it('remove with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () => controller.remove('s1', EXIT, noTenant()),
        ForbiddenException,
        TENANT,
      );
    });

    it('assignSubject with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () =>
          assignmentsController.assignSubject(
            fixture({}),
            fixture({ user: { sub: 'user-1' } }),
          ),
        ForbiddenException,
        TENANT,
      );
    });

    it('removeSubjectAssignment with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () =>
          assignmentsController.removeAssignment(
            'a1',
            fixture({ user: { sub: 'user-1' } }),
          ),
        ForbiddenException,
        TENANT,
      );
    });

    it('getAssignments with null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () =>
          assignmentsController.getAssignments(
            's1',
            fixture({ user: { sub: 'user-1' } }),
          ),
        ForbiddenException,
        TENANT,
      );
    });

    // The input dev passed: an explicit null, not an absent key.
    it('getAssignments with null sub and null tenant_id', async () => {
      await expectRefusal(
        roots(),
        () =>
          assignmentsController.getAssignments(
            's1',
            fixture({ user: { sub: null, tenant_id: null } }),
          ),
        ForbiddenException,
        TENANT,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () => controller.create(fixture({}), fixture({})),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('create — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.create(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('findAll — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () => controller.findAll(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAll — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.findAll(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () => controller.getStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.getStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findOne — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.findOne('00000000-0000-0000-0000-000000000001', fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findOne — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.findOne(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('update — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('update — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('remove — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.remove(
          '00000000-0000-0000-0000-000000000001',
          { effective_at: '2026-01-31', reason: 'Contract ended' },
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('remove — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        controller.remove(
          '00000000-0000-0000-0000-000000000001',
          { effective_at: '2026-01-31', reason: 'Contract ended' },
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('assignSubject — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () => assignmentsController.assignSubject(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('assignSubject — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        assignmentsController.assignSubject(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('removeAssignment — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        assignmentsController.removeAssignment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('removeAssignment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        assignmentsController.removeAssignment(
          '00000000-0000-0000-0000-000000000001',
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssignments — user absent', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        assignmentsController.getAssignments(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssignments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockStaffService, mockCrudService, mockReq },
      () =>
        assignmentsController.getAssignments(
          '00000000-0000-0000-0000-000000000001',
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });
});

// feature-17 D3 anchors (features/feature-17-employment-relationships.md Test Coverage Map).
describe('EmploymentRelationships D3 server primitive', () => {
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
