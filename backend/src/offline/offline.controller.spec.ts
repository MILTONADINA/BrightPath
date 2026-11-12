import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OfflineController } from './offline.controller';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import * as boundaries from './offline-boundaries.helper';
import { configureApp } from '../app-setup';
import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';

describe('OfflineController', () => {
  let packs: {
    list: jest.Mock;
    create: jest.Mock;
    recordDownload: jest.Mock;
    logInstall: jest.Mock;
  };
  let controller: OfflineController;
  const req = (tenant?: string | null) =>
    ({ user: { sub: 'u1', tenant_id: tenant } }) as never;

  beforeEach(() => {
    packs = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'p1' }),
      recordDownload: jest.fn().mockResolvedValue(undefined),
      logInstall: jest.fn().mockResolvedValue(undefined),
    };
    controller = new OfflineController(packs as never);
  });

  describe('feature 27 FR-010: offline packs are admission-gated (FIRST_SCHOOL_PORTAL_V1)', () => {
    it('list, create and download answer RELEASE.OPERATION.DISABLED before any read or write', async () => {
      expect(() => controller.list(req('t1'), 'cls-1')).toThrow(
        expect.objectContaining({
          status: 404,
          response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
        }),
      );
      expect(() => controller.create(req('t1'), { name: 'X' })).toThrow(
        expect.objectContaining({ status: 404 }),
      );
      await expect(
        controller.download(req('t1'), 'pack-1', { device_info: {} }),
      ).rejects.toMatchObject({
        status: 404,
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
      expect(packs.list).not.toHaveBeenCalled();
      expect(packs.create).not.toHaveBeenCalled();
      expect(packs.recordDownload).not.toHaveBeenCalled();
    });

    it('admits packs only when a native offline operation or PWA journey is admitted', () => {
      const base = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY;
      expect(() => boundaries.assertOfflinePacksAdmitted('offline.packs.list', base)).toThrow();
      const nativeOnline = {
        ...base,
        nativeOperations: [
          { catalogueOperationId: 'grades.read', offline: false, effectfulProvider: false },
        ],
      };
      expect(() =>
        boundaries.assertOfflinePacksAdmitted('offline.packs.list', nativeOnline),
      ).toThrow();
      const nativeOffline = {
        ...base,
        nativeOperations: [
          {
            catalogueOperationId: 'attendance.capture.commit',
            offline: true,
            effectfulProvider: false,
          },
        ],
      };
      expect(() =>
        boundaries.assertOfflinePacksAdmitted('offline.packs.download', nativeOffline),
      ).not.toThrow();
      // PWA mode on without an admitted journey still admits nothing.
      const pwaOnEmpty = { ...base, pwaMode: 'on' as const };
      expect(() =>
        boundaries.assertOfflinePacksAdmitted('offline.packs.create', pwaOnEmpty),
      ).toThrow();
    });

    it('derives scope from the JWT first, like the install gate (no tenant -> 400, never a read)', () => {
      expect(() => controller.list(req(null))).toThrow(BadRequestException);
      expect(packs.list).not.toHaveBeenCalled();
    });
  });

  it('primitive: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache', async () => {
    // (1) Every authenticated API response is marked no-store by the global
    // middleware in app-setup.ts, so no shared, CDN or service-worker cache
    // (marketing's included) may keep it, even when reached through an
    // incidental URL.
    const middlewares: Array<(req: unknown, res: unknown, next: () => void) => void> = [];
    const app = {
      useGlobalInterceptors: jest.fn(),
      getHttpAdapter: () => ({ getInstance: () => ({ set: jest.fn() }) }),
      use: (fn: (req: unknown, res: unknown, next: () => void) => void) => {
        middlewares.push(fn);
      },
      useGlobalPipes: jest.fn(),
      useGlobalFilters: jest.fn(),
      useGlobalGuards: jest.fn(),
      enableCors: jest.fn(),
      enableVersioning: jest.fn(),
      setGlobalPrefix: jest.fn(),
      get: jest.fn(),
    };
    try {
      configureApp(app as never, { skipCors: true });
    } catch {
      // Later setup steps (swagger, filters) may need a real app; the cache
      // middleware is registered before them and is all this case inspects.
    }
    const headers: Record<string, string> = {};
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k.toLowerCase()] = v;
      },
    };
    for (const mw of middlewares) {
      if (mw.length !== 3) continue;
      try {
        mw({ headers: {}, method: 'GET', url: '/lms/offline/packs' }, res, () => undefined);
      } catch {
        // helmet and other middlewares need a full response object; ignore.
      }
    }
    expect(headers['cache-control']).toMatch(/(^|[,\s])no-store([,\s]|$)/);
    expect(headers['surrogate-control']).toBe('no-store');

    // (2) The authenticated offline routes deny before any read: no tenant data
    // is ever produced for a cache to retain while no journey is admitted.
    expect(() => controller.list(req('t1'))).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    await expect(
      controller.install(req('t1'), {
        device_info: { platform: 'android' },
        install_source: 'browser',
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(packs.list).not.toHaveBeenCalled();
    expect(packs.logInstall).not.toHaveBeenCalled();
  });

  describe('behaviour once a journey is admitted (profile seam)', () => {
    let packsSpy: jest.SpyInstance;
    beforeEach(() => {
      packsSpy = jest
        .spyOn(boundaries, 'assertOfflinePacksAdmitted')
        .mockImplementation(() => undefined);
    });
    afterEach(() => packsSpy.mockRestore());

    it('rejects a request with no tenant context', () => {
      expect(() => controller.list(req(null))).toThrow(BadRequestException);
      expect(() => controller.list({ user: undefined } as never)).toThrow(
        BadRequestException,
      );
    });

    it('lists packs, forwarding the class filter', async () => {
      await controller.list(req('t1'), 'cls-1');
      expect(packs.list).toHaveBeenCalledWith('t1', 'cls-1', 'u1');
    });

    it('creates a pack scoped to the JWT tenant', async () => {
      await controller.create(req('t1'), { name: 'X' });
      expect(packs.create).toHaveBeenCalledWith('t1', { name: 'X' }, 'u1');
    });

    it('records a download using the JWT user + tenant', async () => {
      const out = await controller.download(req('t1'), 'pack-1', {
        device_info: { device_id: 'd1' },
      });
      expect(packs.recordDownload).toHaveBeenCalledWith('t1', 'u1', 'pack-1', {
        device_id: 'd1',
      });
      expect(out).toEqual({ success: true });
    });
  });

  it('FR-011: refuses a PWA install with RELEASE.OPERATION.DISABLED while PWA mode is off, writing nothing', async () => {
    await expect(
      controller.install(req('t1'), {
        device_info: { platform: 'android' },
        install_source: 'browser',
      }),
    ).rejects.toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    expect(packs.logInstall).not.toHaveBeenCalled();
  });

  describe('RBAC posture (guard metadata)', () => {
    const reflector = new Reflector();
    // Mirror RolesGuard.canActivate: SKIP_ROLES is resolved [handler, class]
    // first and short-circuits, so a class-level skip would defeat any
    // method @Roles(). These assertions prove the skip is NOT on the class.
    const skip = (method: keyof OfflineController) =>
      reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, [
        OfflineController.prototype[method],
        OfflineController,
      ]);
    const roles = (method: keyof OfflineController) =>
      reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        OfflineController.prototype[method],
        OfflineController,
      ]);

    it('does NOT apply @SkipRoles() at the class level', () => {
      expect(reflector.get(SKIP_ROLES_KEY, OfflineController)).toBeUndefined();
    });

    it('keeps consumer routes (list/download/install) auth-only via @SkipRoles', () => {
      expect(skip('list')).toBe(true);
      expect(skip('download')).toBe(true);
      expect(skip('install')).toBe(true);
      // No role policy on consumer routes (skip is sufficient).
      expect(roles('list')).toBeUndefined();
    });

    it('gates the authoring write (create) behind staff roles, never skipped', () => {
      expect(skip('create')).toBeUndefined();
      expect(roles('create')).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ]);
    });
  });
});
