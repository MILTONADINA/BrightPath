import { ForbiddenException } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsController } from './students.controller';
import { StudentsLifecycleController } from './students-lifecycle.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';

describe('StudentsController', () => {
  let controller: StudentsController;
  let lifecycle: StudentsLifecycleController;

  const mockStudentsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    updateStatus: jest.fn(),
    remove: jest.fn(),
    getStats: jest.fn(),
  };

  const mockReqSub = (sub = 'user-1', tenantId = 'tenant-1') =>
    ({
      user: { sub, tenant_id: tenantId },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['organization-1'],
      },
    }) as any;

  // Typed request stub: only the identity claims the route reads, no
  // organizationScope (the RolesGuard has not run).
  const reqWithUser = (user: RoleScopedRequest['user']): RoleScopedRequest => ({
    user,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsController, StudentsLifecycleController],
      providers: [
        // StudentsListReadGuard (INV-AUTHZ-046) injects PrismaService; the guard is not exercised here.
        { provide: PrismaService, useValue: {} },
        { provide: StudentsService, useValue: mockStudentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudentsController>(StudentsController);
    lifecycle = module.get(StudentsLifecycleController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('admits a standalone WARDEN to the organization-scoped picker', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      StudentsController.prototype.findAll,
    ) as UserRole[];
    expect(roles).toContain(UserRole.WARDEN);
  });

  // ========== CREATE ==========
  describe('create', () => {
    it('should call service with data and user sub', () => {
      const data = { first_name: 'John', last_name: 'Doe' } as any;
      controller.create(data, mockReqSub());
      expect(mockStudentsService.create).toHaveBeenCalledWith(data, 'user-1');
    });
  });

  // ========== FIND ALL ==========
  describe('findAll', () => {
    it('should call service with userId, search, status, classId, and pagination defaults', async () => {
      mockStudentsService.findAll.mockResolvedValue({
        data: [],
        meta: { total: 0 },
      });
      const result = await controller.findAll(mockReqSub(), {
        search: 'John',
        status: 'active',
        class_id: 'c1',
      });
      expect(mockStudentsService.findAll).toHaveBeenCalledWith({
        userId: 'user-1',
        tenantId: 'tenant-1',
        search: 'John',
        status: 'active',
        classId: 'c1',
        page: 1,
        limit: 25,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['organization-1'],
        },
        identityOnly: false,
      });
      // F-043: controller lifts the service { data, meta } into a single
      // envelope { success, data, meta } so the interceptor doesn't double-nest.
      expect(result).toEqual({ success: true, data: [], meta: { total: 0 } });
    });

    it('should use provided pagination values', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [] });
      await controller.findAll(mockReqSub(), { page: 3, limit: 50 } as any);
      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ page: 3, limit: 50 }),
      );
    });

    it('should pass undefined for optional filters when not provided', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [] });
      await controller.findAll(mockReqSub(), {});
      expect(mockStudentsService.findAll).toHaveBeenCalledWith({
        userId: 'user-1',
        tenantId: 'tenant-1',
        search: undefined,
        status: undefined,
        classId: undefined,
        page: 1,
        limit: 25,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['organization-1'],
        },
        identityOnly: false,
      });
    });

    it('selects identity-only output for a standalone WARDEN', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [], meta: {} });
      const request = {
        ...mockReqSub('warden-1'),
        authorizedRoles: ['warden'],
      } as any;
      await controller.findAll(request, {});
      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          identityOnly: true,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['organization-1'],
          },
        }),
      );
    });

    it('clamps TEACHER@school A plus WARDEN@school B to identity-only', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [], meta: {} });
      const request = {
        ...mockReqSub('mixed-role-1'),
        authorizedRoles: [UserRole.TEACHER, UserRole.WARDEN],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a', 'school-b'],
        },
      } as any;

      await controller.findAll(request, {});

      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          identityOnly: true,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a', 'school-b'],
          },
        }),
      );
    });

    it('preserves the broader projection when no WARDEN authorized the route', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [], meta: {} });
      const request = {
        ...mockReqSub('teacher-1'),
        authorizedRoles: [UserRole.TEACHER],
      } as any;

      await controller.findAll(request, {});

      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ identityOnly: false }),
      );
    });

    it('fails closed when RolesGuard scope is absent', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [], meta: {} });
      await controller.findAll(
        reqWithUser({ sub: 'warden-1', tenant_id: 'tenant-1' }),
        new ListStudentsQueryDto(),
      );
      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationScope: { tenantWide: false, organizationIds: [] },
        }),
      );
    });

    it('refuses a list request without a tenant before the service runs', async () => {
      await expect(
        controller.findAll(
          reqWithUser({ sub: 'u1' }),
          new ListStudentsQueryDto(),
        ),
      ).rejects.toThrow('Tenant context required');
      expect(mockStudentsService.findAll).not.toHaveBeenCalled();
    });
  });

  // ========== STATS ==========
  describe('getStats', () => {
    it('should call service with user sub', () => {
      mockStudentsService.getStats.mockResolvedValue({ total: 100 });
      const req = mockReqSub();
      controller.getStats(req);
      expect(mockStudentsService.getStats).toHaveBeenCalledWith('user-1', {
        userId: 'user-1',
        tenantId: 'tenant-1',
        organizationScope: req.organizationScope,
        authorizedRoleRows: undefined,
      });
    });
  });

  // ========== FIND ONE ==========
  describe('findOne', () => {
    it('should call service with id and user sub', () => {
      mockStudentsService.findOne.mockResolvedValue({ id: 's1' });
      const req = mockReqSub();
      controller.findOne('s1', req);
      expect(mockStudentsService.findOne).toHaveBeenCalledWith('s1', 'user-1', {
        organizationScope: req.organizationScope,
        authorizedRoles: undefined,
        authorizedRoleRows: undefined,
        tenantId: 'tenant-1',
      });
    });

    it('refuses a request without a tenant before the service runs', () => {
      const req = { ...mockReqSub(), user: { sub: 'user-1' } };
      expect(() => controller.findOne('s1', req)).toThrow(
        'Tenant context required',
      );
      expect(mockStudentsService.findOne).not.toHaveBeenCalled();
    });
  });

  // ========== UPDATE ==========
  describe('update', () => {
    it('should call service with id, data, and user sub', () => {
      const data = { first_name: 'Jane' } as any;
      lifecycle.update('s1', data, mockReqSub());
      expect(mockStudentsService.update).toHaveBeenCalledWith(
        's1',
        data,
        'user-1',
        { tenantWide: false, organizationIds: ['organization-1'] },
      );
    });
  });

  // ========== UPDATE STATUS ==========
  describe('updateStatus', () => {
    it('should call service with id, status value, and user sub', () => {
      const dto = { status: 'graduated' } as any;
      lifecycle.updateStatus('s1', dto, mockReqSub());
      expect(mockStudentsService.updateStatus).toHaveBeenCalledWith(
        's1',
        'graduated',
        'user-1',
        studentReadScopeWhere(mockReqSub()),
        'tenant-1',
      );
    });
  });

  // ========== REMOVE ==========
  describe('remove', () => {
    it('should call service with id and user sub', () => {
      lifecycle.remove('s1', mockReqSub());
      expect(mockStudentsService.remove).toHaveBeenCalledWith(
        's1',
        'user-1',
        studentReadScopeWhere(mockReqSub()),
        'tenant-1',
      );
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from findOne', async () => {
      mockStudentsService.findOne.mockRejectedValue(new Error('Not found'));
      await expect(controller.findOne('bad-id', mockReqSub())).rejects.toThrow(
        'Not found',
      );
    });

    it('should propagate errors from create', async () => {
      mockStudentsService.create.mockRejectedValue(new Error('Duplicate'));
      await expect(controller.create({} as any, mockReqSub())).rejects.toThrow(
        'Duplicate',
      );
    });

    it('should propagate errors from remove', async () => {
      mockStudentsService.remove.mockRejectedValue(new Error('Forbidden'));
      await expect(lifecycle.remove('s1', mockReqSub())).rejects.toThrow(
        'Forbidden',
      );
    });
  });

  // ========== BRANCH COVERAGE ==========
  describe('branch: findAll pagination defaults', () => {
    it('should use default page=1 limit=25', async () => {
      mockStudentsService.findAll.mockResolvedValue({ data: [], total: 0 });
      await controller.findAll(
        reqWithUser({ sub: 'u1', tenant_id: 'tenant-1' }),
        new ListStudentsQueryDto(),
      );
      expect(mockStudentsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 25 }),
      );
    });
  });

  it('getStats — falsy tenant/sub — refused with UnauthorizedException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getStats, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      UnauthorizedException,
    );
  });

  it('findOne — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.findOne, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      ForbiddenException,
    );
  });

  it('remove — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(lifecycle.remove, lifecycle, [
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ]),
      ForbiddenException,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({
    mockStudentsService,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});
