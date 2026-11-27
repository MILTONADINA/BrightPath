import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsLifecycleController } from './students-lifecycle.controller';
import { StudentsService } from './students.service';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';

const proto = StudentsLifecycleController.prototype;
const ID = '00000000-0000-4000-8000-000000000001';

describe('StudentsLifecycleController', () => {
  let controller: StudentsLifecycleController;
  const service = {
    update: jest.fn(),
    updateStatus: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsLifecycleController],
      providers: [{ provide: StudentsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsLifecycleController);
  });

  afterEach(() => jest.clearAllMocks());

  it('update forwards the id, body, actor and the route school scope', () => {
    const scope = { tenantWide: false, organizationIds: ['s-1'] };
    const dto = { first_name: 'A' };
    controller.update(ID, dto, {
      user: { sub: 'u-1' },
      organizationScope: scope,
    } as never);
    expect(service.update).toHaveBeenCalledWith(ID, dto, 'u-1', scope);
  });

  it('update with no scope on the request passes an empty scope, never a wide one', () => {
    controller.update(ID, {}, { user: { sub: 'u-1' } } as never);
    expect(service.update).toHaveBeenCalledWith(ID, {}, 'u-1', {
      tenantWide: false,
      organizationIds: [],
    });
  });

  it('updateStatus and remove forward the actor', () => {
    const req = {
      user: { sub: 'u-1', tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    } as never;
    // The route's school predicate travels with the write's row read.
    const readScope = studentReadScopeWhere(req);
    controller.updateStatus(ID, { status: 'active' } as never, req);
    expect(service.updateStatus).toHaveBeenCalledWith(
      ID,
      'active',
      'u-1',
      readScope,
      'tenant-1',
    );
    controller.remove(ID, req);
    expect(service.remove).toHaveBeenCalledWith(
      ID,
      'u-1',
      readScope,
      'tenant-1',
    );
    expect(readScope).toEqual({ organization_id: { in: ['school-1'] } });
  });

  it('updateStatus and remove refuse a request without a tenant', () => {
    const req = {
      user: { sub: 'u-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    } as never;
    expect(() =>
      controller.updateStatus(ID, { status: 'active' } as never, req),
    ).toThrow('Tenant context required');
    expect(() => controller.remove(ID, req)).toThrow('Tenant context required');
    expect(service.updateStatus).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });

  it.each(['update', 'updateStatus', 'remove'] as const)(
    '%s is ADMIN-only',
    (name) => {
      expect(Reflect.getMetadata(ROLES_KEY, proto[name])).toEqual([
        UserRole.ADMIN,
      ]);
    },
  );

  it.each(['updateStatus', 'remove'] as const)(
    '%s sits behind the student school-scope guard',
    (name) => {
      expect(Reflect.getMetadata(GUARDS_METADATA, proto[name])).toContain(
        StudentSchoolScopeGuard,
      );
    },
  );

  it.each([
    ['update', 'StudentsController_update'],
    ['updateStatus', 'StudentsController_updateStatus'],
    ['remove', 'StudentsController_remove'],
  ] as const)(
    '%s keeps the published operationId so generated clients are not renamed',
    (name, operationId) => {
      expect(
        Reflect.getMetadata('swagger/apiOperation', proto[name]),
      ).toMatchObject({ operationId });
    },
  );
});
