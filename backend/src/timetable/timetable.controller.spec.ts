import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { requestFixture } from '../../test/request-fixture';
import { CreateTimetableDto } from './dto/timetable.dto';
import { TimetableQueryDto } from './dto/timetable.dto';
import { UpdateTimetableDto } from './dto/timetable.dto';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TimetableController } from './timetable.controller';
import { TimetableLifecycleController } from './timetable-lifecycle.controller';
import { TimetableService } from './timetable.service';
import { TIMETABLE_ACTIVE_READ_ROLES } from './timetable-policy.roles';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TimetableController', () => {
  let controller: TimetableController;
  let lifecycle: TimetableLifecycleController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimetableController, TimetableLifecycleController],
      providers: [{ provide: TimetableService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TimetableController>(TimetableController);
    lifecycle = module.get<TimetableLifecycleController>(
      TimetableLifecycleController,
    );
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string; sub: string }>) =>
    ({ user: { tenant_id: 'tenant-1', sub: 'u1', ...overrides } }) as any;

  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  const getSvc = () => controller['timetableService'] as any;

  // =========================================================================
  // TIMETABLES CRUD
  // =========================================================================
  describe('create', () => {
    it('should create timetable with tenant_id', async () => {
      getSvc().create = jest.fn().mockResolvedValue({ id: 'tt1' });
      const dto = { name: 'Term 1 Timetable' };
      const result = await controller.create(dto as any, mockReq());
      expect(getSvc().create).toHaveBeenCalledWith(dto, 'tenant-1', 'u1');
      expect(result.id).toBe('tt1');
    });
  });

  describe('findAll', () => {
    it('should pass filters with isActive true', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);
      await controller.findAll(mockReq(), {
        academicYearId: 'ay1',
        termId: 't1',
        isActive: 'true',
      } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        {
          academicYearId: 'ay1',
          termId: 't1',
          isActive: true,
        },
        'u1',
      );
    });

    it('should pass isActive false', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);
      await controller.findAll(mockReq(), { isActive: 'false' } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ isActive: false }),
        'u1',
      );
    });

    it('should pass isActive undefined for non-boolean string', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);
      await controller.findAll(mockReq(), { isActive: undefined } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ isActive: undefined }),
        'u1',
      );
    });

    it('isActive=other resolves to undefined', () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);
      controller.findAll(mockReq(), { isActive: 'yes' } as any);
      expect(getSvc().findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ isActive: undefined }),
        'u1',
      );
    });
  });

  describe('findActive', () => {
    it('should return active timetable', async () => {
      getSvc().findActive = jest
        .fn()
        .mockResolvedValue({ id: 'tt1', is_active: true });
      const result = await lifecycle.findActive(mockReq());
      expect(getSvc().findActive).toHaveBeenCalledWith(
        'tenant-1',
        'u1',
        TIMETABLE_ACTIVE_READ_ROLES,
      );
      expect(result.is_active).toBe(true);
    });
  });

  describe('getStats', () => {
    it('should return timetable stats', async () => {
      getSvc().getStats = jest
        .fn()
        .mockResolvedValue({ coverage: 85, conflicts: 2 });
      const result = await lifecycle.getStats(mockReq());
      expect(getSvc().getStats).toHaveBeenCalledWith('tenant-1', 'u1');
      expect(result.coverage).toBe(85);
    });
  });

  describe('findOne', () => {
    it('should find timetable by ID', async () => {
      getSvc().findById = jest.fn().mockResolvedValue({ id: 'tt1' });
      const result = await controller.findOne('tt1', mockReq());
      expect(getSvc().findById).toHaveBeenCalledWith('tt1', 'tenant-1', 'u1');
      expect(result.id).toBe('tt1');
    });
  });

  describe('update', () => {
    it('should update timetable', async () => {
      getSvc().update = jest.fn().mockResolvedValue({ id: 'tt1' });
      await controller.update('tt1', { name: 'Updated' } as any, mockReq());
      expect(getSvc().update).toHaveBeenCalledWith(
        'tt1',
        'tenant-1',
        { name: 'Updated' },
        'u1',
      );
    });
  });

  describe('remove', () => {
    it('should delete timetable', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({ id: 'tt1' });
      await controller.remove('tt1', mockReq());
      expect(getSvc().delete).toHaveBeenCalledWith('tt1', 'tenant-1', 'u1');
    });
  });

  describe('setActive', () => {
    it('should activate a timetable', async () => {
      getSvc().setActive = jest.fn().mockResolvedValue({ success: true });
      await lifecycle.setActive('tt1', mockReq());
      expect(getSvc().setActive).toHaveBeenCalledWith('tt1', 'tenant-1', 'u1');
    });
  });

  describe('clearTimetable', () => {
    it('should clear all entries from timetable', async () => {
      getSvc().clearTimetable = jest.fn().mockResolvedValue({ count: 10 });
      await controller.clearTimetable('tt1', mockReq());
      expect(getSvc().clearTimetable).toHaveBeenCalledWith(
        'tt1',
        'tenant-1',
        'u1',
      );
    });
  });

  // =========================================================================
  // Branch coverage — null/undefined tenant_id
  // =========================================================================
  describe('branch: create with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().create = jest.fn().mockResolvedValue({ id: 'tt1' });
      await expect(
        Promise.resolve().then(() =>
          controller.create(
            Object.assign(new CreateTimetableDto(), { name: 'T' }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().create).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAll with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findAll = jest.fn().mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findAll(noTenantReq(), new TimetableQueryDto()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findAll).not.toHaveBeenCalled();
    });
  });

  describe('branch: findActive with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findActive = jest.fn().mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() => lifecycle.findActive(noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findActive).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().getStats = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => lifecycle.getStats(noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().getStats).not.toHaveBeenCalled();
    });
  });

  describe('branch: findOne with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findById = jest.fn().mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() => controller.findOne('id1', noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findById).not.toHaveBeenCalled();
    });
  });

  describe('branch: update with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().update = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.update('id1', new UpdateTimetableDto(), noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().update).not.toHaveBeenCalled();
    });
  });

  describe('branch: remove with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().delete = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.remove('id1', noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().delete).not.toHaveBeenCalled();
    });
  });

  describe('branch: setActive with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().setActive = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => lifecycle.setActive('id1', noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().setActive).not.toHaveBeenCalled();
    });
  });

  describe('branch: clearTimetable with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().clearTimetable = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.clearTimetable('id1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().clearTimetable).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user undefined
  // =========================================================================
  it('create with undefined req.user', async () => {
    getSvc().create = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.create(new CreateTimetableDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().create).not.toHaveBeenCalled();
  });

  it('findAll with undefined req.user', async () => {
    getSvc().findAll = jest.fn().mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.findAll(
          reqNoUser(),
          Object.assign(new TimetableQueryDto(), { isActive: 'maybe' }),
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findAll).not.toHaveBeenCalled();
  });

  it('findActive with undefined req.user', async () => {
    getSvc().findActive = jest.fn().mockResolvedValue(null);
    await expect(
      Promise.resolve().then(() => lifecycle.findActive(reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findActive).not.toHaveBeenCalled();
  });

  it('getStats with undefined req.user', async () => {
    getSvc().getStats = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => lifecycle.getStats(reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().getStats).not.toHaveBeenCalled();
  });

  it('findOne with undefined req.user', async () => {
    getSvc().findById = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => controller.findOne('tt1', reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findById).not.toHaveBeenCalled();
  });

  it('update with undefined req.user', async () => {
    getSvc().update = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.update('tt1', new UpdateTimetableDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().update).not.toHaveBeenCalled();
  });

  it('remove with undefined req.user', async () => {
    getSvc().delete = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => controller.remove('tt1', reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().delete).not.toHaveBeenCalled();
  });

  it('setActive with undefined req.user', async () => {
    getSvc().setActive = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => lifecycle.setActive('tt1', reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().setActive).not.toHaveBeenCalled();
  });

  it('clearTimetable with undefined req.user', async () => {
    getSvc().clearTimetable = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.clearTimetable('tt1', reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().clearTimetable).not.toHaveBeenCalled();
  });

  // ========== MISSING IDENTITY: FAIL CLOSED ==========

  // Every route reads tenant and actor from the verified JWT. A request without
  // them is refused before the service runs (Prisma is service_role: a
  // tenantless call would be an unscoped query).
  const ID = '00000000-0000-0000-0000-000000000001';
  /** Every service method a route may reach, as a fresh spy. */
  beforeEach(() => {
    for (const m of [
      'clearTimetable',
      'create',
      'delete',
      'findActive',
      'findAll',
      'findById',
      'getStats',
      'setActive',
      'update',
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
      'create',
      () => controller['timetableService'],
      'create',
      (r) => controller.create(new CreateTimetableDto(), r),
      ForbiddenException,
    ],
    [
      'findAll',
      () => controller['timetableService'],
      'findAll',
      (r) => controller.findAll(r, new TimetableQueryDto()),
      ForbiddenException,
    ],
    [
      'findActive',
      () => controller['timetableService'],
      'findActive',
      (r) => lifecycle.findActive(r),
      ForbiddenException,
    ],
    [
      'getStats',
      () => controller['timetableService'],
      'getStats',
      (r) => lifecycle.getStats(r),
      ForbiddenException,
    ],
    [
      'findOne',
      () => controller['timetableService'],
      'findById',
      (r) => controller.findOne(ID, r),
      ForbiddenException,
    ],
    [
      'update',
      () => controller['timetableService'],
      'update',
      (r) => controller.update(ID, new UpdateTimetableDto(), r),
      ForbiddenException,
    ],
    [
      'remove',
      () => controller['timetableService'],
      'delete',
      (r) => controller.remove(ID, r),
      ForbiddenException,
    ],
    [
      'setActive',
      () => controller['timetableService'],
      'setActive',
      (r) => lifecycle.setActive(ID, r),
      ForbiddenException,
    ],
    [
      'clearTimetable',
      () => controller['timetableService'],
      'clearTimetable',
      (r) => controller.clearTimetable(ID, r),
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
          'create',
          'findAll',
          'findActive',
          'getStats',
          'findOne',
          'update',
          'remove',
          'setActive',
          'clearTimetable',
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
