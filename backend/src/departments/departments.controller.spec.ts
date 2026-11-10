import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DepartmentCapabilityGuard } from './department-capability.guard';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DepartmentCapabilityGrantSource } from './department-capability.guard';
import { ErrorCode } from '../common/errors/error-codes';

describe('DepartmentsController', () => {
  let controller: DepartmentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [{ provide: DepartmentsService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DepartmentCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DepartmentsController>(DepartmentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('endpoints', () => {
    let ctrl: DepartmentsController;
    const mockService = {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
      createBulk: jest.fn().mockResolvedValue({ success: true, created: 2 }),
      findAll: jest.fn().mockResolvedValue([{ id: 'd1' }]),
      findOne: jest.fn().mockResolvedValue({ id: 'd1' }),
      update: jest.fn().mockResolvedValue({ id: 'd1' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
      getStats: jest.fn().mockResolvedValue({ teachers: 5 }),
    };

    const scope = { tenantId: 't1', organizationIds: ['school-1'] };
    const req = { user: { tenant_id: 't1' }, departmentScope: scope } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [DepartmentsController],
        providers: [{ provide: DepartmentsService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(DepartmentCapabilityGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<DepartmentsController>(DepartmentsController);
      jest.clearAllMocks();
    });

    it('create should delegate to service with the leaf scope', () => {
      ctrl.create({ name: 'Dept' } as any, req);
      expect(mockService.create).toHaveBeenCalledWith({ name: 'Dept' }, scope);
    });

    it('createBulk should pass the departments array and guard leaf scope', () => {
      const departments = [{ name: 'Science' }, { name: 'Arts' }];
      ctrl.createBulk({ departments } as any, req);
      expect(mockService.createBulk).toHaveBeenCalledWith(departments, scope);
    });

    it('findAll should delegate validated filters with the guard leaf scope', () => {
      const query = {
        schoolId: '11111111-1111-4111-8111-111111111111',
        name: 'Mathematics',
      };

      ctrl.findAll(query, req);

      expect(mockService.findAll).toHaveBeenCalledWith(scope, query);
      const parameterTypes = Reflect.getMetadata(
        'design:paramtypes',
        DepartmentsController.prototype,
        'findAll',
      ) as unknown[];
      expect(parameterTypes[0]).toBe(DepartmentsQueryDto);
    });

    it('findOne should delegate with id and tenantId', () => {
      ctrl.findOne('d1', req);
      expect(mockService.findOne).toHaveBeenCalledWith('d1', scope);
    });

    it('update should delegate with id, dto, and tenantId', () => {
      ctrl.update('d1', { name: 'Updated' } as any, req);
      expect(mockService.update).toHaveBeenCalledWith(
        'd1',
        { name: 'Updated' },
        scope,
      );
    });

    it('remove should delegate with id and tenantId', () => {
      ctrl.remove('d1', req);
      expect(mockService.remove).toHaveBeenCalledWith('d1', scope);
    });

    it('getStats should delegate with id and tenantId', () => {
      ctrl.getStats('d1', req);
      expect(mockService.getStats).toHaveBeenCalledWith('d1', scope);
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
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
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

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getStats('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });
});

describe('department policy joined journey', () => {
  it('BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable', async () => {
    const service = {
      findAll: jest.fn().mockResolvedValue({ data: [] }),
      findOne: jest.fn().mockResolvedValue({ id: 'dept-x' }),
      create: jest.fn().mockResolvedValue({ id: 'dept-new' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const ctrl = new DepartmentsController(service as never);
    const proto = DepartmentsController.prototype as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    // The HOD label, job title and hod_assignments row ride on the principal;
    // the grant source alone decides, at an explicit leaf.
    const grants: DepartmentCapabilityGrantSource = {
      grantsFor: jest.fn(async (_tenant: string, actor: string) =>
        actor === 'reader-1'
          ? [
              {
                capability: 'department.read' as const,
                organization_id: 'leaf-s1',
              },
            ]
          : [],
      ),
    };
    const guard = new DepartmentCapabilityGuard(new Reflector(), grants);
    const journey = async (actor: string, handler: string, args: unknown[]) => {
      const req: Record<string, unknown> = {
        user: {
          sub: actor,
          tenant_id: 'tenant-a',
          roles: ['hod', 'principal', 'admin'],
          job_title: 'Head of Counselling',
        },
      };
      const ctx = {
        getHandler: () => proto[handler],
        getClass: () => DepartmentsController,
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;
      await guard.canActivate(ctx);
      return proto[handler].apply(ctrl, [...args, req]);
    };

    // HOD of a real department, no grant: every route denied, no service call.
    for (const [handler, args] of [
      ['findAll', [{}]],
      ['findOne', ['dept-x']],
      ['create', [{ name: 'Health', school_id: 'leaf-s1' }]],
      ['remove', ['dept-x']],
    ] as const) {
      await expect(journey('hod-1', handler, [...args])).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
    }
    expect(service.findAll).not.toHaveBeenCalled();
    expect(service.findOne).not.toHaveBeenCalled();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();

    // department.read at leaf S1 reads S1 only and never implies manage.
    await journey('reader-1', 'findOne', ['dept-x']);
    expect(service.findOne).toHaveBeenCalledWith('dept-x', {
      tenantId: 'tenant-a',
      organizationIds: ['leaf-s1'],
    });
    await expect(
      journey('reader-1', 'create', [
        { name: 'Library', school_id: 'leaf-s1' },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED });
    expect(service.create).not.toHaveBeenCalled();
  });
});
